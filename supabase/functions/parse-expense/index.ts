// index.ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { validateExpense, ExpenseData } from "./schema.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }

    try {
        const supabaseClient = createClient(
            Deno.env.get('SUPABASE_URL') ?? '',
            Deno.env.get('SUPABASE_ANON_KEY') ?? '',
            { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
        );

        const {
            data: { user },
        } = await supabaseClient.auth.getUser();

        if (!user) {
            return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        }

        const { message_text, message_id } = await req.json();
        let msgId = message_id;
        let text = message_text;

        // 1. Ensure we have the raw message stored
        if (!msgId && text) {
            const { data: msgData, error: msgError } = await supabaseClient
                .from('expense_messages')
                .insert({ user_id: user.id, raw_text: text })
                .select()
                .single();

            if (msgError) throw msgError;
            msgId = msgData.id;
        } else if (msgId && !text) {
            // If only ID provided, fetch text (optional, but good for robustness if we change flow)
            const { data: msgData, error: msgError } = await supabaseClient
                .from('expense_messages')
                .select('raw_text')
                .eq('id', msgId)
                .single();
            if (msgError) throw msgError;
            text = msgData.raw_text;
        }

        if (!text) {
            return new Response(JSON.stringify({ error: "No text provided" }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
        }

        // 2. Call Groq
        const GROQ_API_KEY = Deno.env.get('GROK_API');
        if (!GROQ_API_KEY) {
            throw new Error("GROK_API not set");
        }

        const prompt = `
      You are a financial transaction parser. Analyze this text: "${text}".
      
      EXPENSE categories: ['Food', 'Transport', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Travel', 'Education', 'Rent', 'Investment', 'Other']
      INCOME categories: ['Salary', 'Freelance', 'Income', 'Refund']
      
      Detect if this is an INCOME (salary, payment received, earned, got paid, refund) or EXPENSE (spent, paid, bought, ordered).
      
      Return a JSON object with:
      - amount (number, always positive)
      - currency (ISO 3-letter code, default to 'INR' for Indian Rupees)
      - category (must be one of the categories listed above)
      - is_income (boolean, true if this is income/salary/payment received)
      - date (YYYY-MM-DD, use today ${new Date().toISOString().split('T')[0]} if not specified)
      - payment_method (string, e.g. "Cash", "Card", "UPI", "Bank Transfer")
      - notes (string, short summary)
      - confidence (number, 0.0 to 1.0)
      
      Output ONLY valid JSON. No markdown.
    `;

        const groqResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [
                    { role: "user", content: prompt }
                ],
                temperature: 0.1
            })
        });

        const groqData = await groqResp.json();

        if (!groqResp.ok || groqData.error) {
            console.error("Groq API Error:", JSON.stringify(groqData));
            throw new Error(`Groq API Error: ${groqData.error?.message || groqResp.statusText}`);
        }

        const rawContent = groqData.choices?.[0]?.message?.content;

        // Clean up markdown block if present
        const jsonStr = rawContent?.replace(/```json/g, '').replace(/```/g, '').trim();

        let parsedData: ExpenseData;
        try {
            parsedData = JSON.parse(jsonStr);
        } catch (e) {
            console.error("Failed to parse Groq output. Raw:", rawContent);
            throw new Error("AI returned invalid JSON");
        }

        // 3. Validation
        const validation = validateExpense(parsedData);
        if (!validation.valid) {
            throw new Error(`Validation failed: ${validation.error}`);
        }

        // 4. Resolve Category ID
        // Note: In refined implementation, we might cache this or use a join, but here we query.
        const { data: catData } = await supabaseClient
            .from('categories')
            .select('id')
            .eq('name', parsedData.category)
            .single();

        // Fallback to 'Other' if not found/hallucinated, or handle error. 
        // For now, let's assume 'Other' if null, or error.
        let finalCatId = catData?.id;
        if (!finalCatId) {
            const { data: otherCat } = await supabaseClient.from('categories').select('id').eq('name', 'Other').single();
            finalCatId = otherCat?.id;
        }

        // 5. Insert Validated Expense
        const { data: expenseData, error: expenseError } = await supabaseClient
            .from('expenses')
            .insert({
                user_id: user.id,
                amount: parsedData.amount,
                currency: parsedData.currency,
                category_id: finalCatId,
                payment_method: parsedData.payment_method,
                expense_date: parsedData.date,
                notes: parsedData.notes,
                confidence: parsedData.confidence,
                source_message_id: msgId
            })
            .select()
            .single();

        if (expenseError) throw expenseError;

        return new Response(JSON.stringify(expenseData), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error) {
        console.error(error);
        return new Response(JSON.stringify({ error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 500,
        });
    }
});
