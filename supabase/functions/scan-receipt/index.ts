import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

        const { data: { user } } = await supabaseClient.auth.getUser();
        if (!user) {
            return new Response("Unauthorized", { status: 401, headers: corsHeaders });
        }

        const formData = await req.formData();
        const file = formData.get('receipt') as File;

        if (!file) {
            return new Response(JSON.stringify({ error: "No file provided" }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400
            });
        }

        // Upload file to Supabase Storage
        const fileName = `${user.id}/${Date.now()}_${file.name}`;
        const { data: uploadData, error: uploadError } = await supabaseClient.storage
            .from('receipts')
            .upload(fileName, file);

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: { publicUrl } } = supabaseClient.storage
            .from('receipts')
            .getPublicUrl(fileName);

        // Convert file to base64 for AI processing
        const arrayBuffer = await file.arrayBuffer();
        const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));

        // Call Groq with vision model to extract receipt data
        const GROQ_API_KEY = Deno.env.get('GROK_API');
        if (!GROQ_API_KEY) {
            throw new Error("GROK_API not set");
        }

        const prompt = `Analyze this receipt image and extract the following information:
- Total amount (number only)
- Vendor/Store name
- Date of purchase (YYYY-MM-DD format)
- List of items with prices if visible
- Payment method if visible

Return ONLY valid JSON with these fields:
{
  "amount": number,
  "vendor": "string",
  "date": "YYYY-MM-DD",
  "items": [{"name": "string", "price": number}],
  "payment_method": "string or null",
  "currency": "INR"
}`;

        // Note: Groq's vision models might have different API
        // For now, we'll use text description if image processing isn't available
        const groqResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: prompt },
                            {
                                type: "image_url",
                                image_url: {
                                    url: `data:${file.type};base64,${base64}`
                                }
                            }
                        ]
                    }
                ],
                temperature: 0.1,
                max_tokens: 1000
            })
        });

        let extractedData = null;

        if (groqResp.ok) {
            const groqData = await groqResp.json();
            const rawContent = groqData.choices?.[0]?.message?.content;
            const jsonStr = rawContent?.replace(/```json/g, '').replace(/```/g, '').trim();
            try {
                extractedData = JSON.parse(jsonStr);
            } catch (e) {
                console.error("Failed to parse AI response:", rawContent);
            }
        }

        // Save receipt to database
        const { data: receiptData, error: receiptError } = await supabaseClient
            .from('receipts')
            .insert({
                user_id: user.id,
                file_url: publicUrl,
                file_name: file.name,
                file_type: file.type,
                extracted_data: extractedData
            })
            .select()
            .single();

        if (receiptError) throw receiptError;

        return new Response(JSON.stringify({
            receipt: receiptData,
            extracted: extractedData
        }), {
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
