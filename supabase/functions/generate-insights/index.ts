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

        // Fetch user's expenses for the last 90 days
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

        const { data: expenses, error: expenseError } = await supabaseClient
            .from('expenses')
            .select(`
                *,
                categories(name)
            `)
            .gte('expense_date', ninetyDaysAgo.toISOString().split('T')[0])
            .order('expense_date', { ascending: false });

        if (expenseError) throw expenseError;

        if (!expenses || expenses.length < 5) {
            return new Response(JSON.stringify({
                insights: [{
                    type: 'info',
                    text: 'Add more expenses to get personalized insights!',
                    icon: '📊'
                }]
            }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }

        // Calculate statistics
        const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        const avgPerExpense = totalSpent / expenses.length;

        // Day of week analysis
        const dayStats: Record<number, { total: number; count: number }> = {};
        expenses.forEach(e => {
            const day = new Date(e.expense_date).getDay();
            if (!dayStats[day]) dayStats[day] = { total: 0, count: 0 };
            dayStats[day].total += Number(e.amount);
            dayStats[day].count++;
        });

        // Category analysis
        const categoryStats: Record<string, number> = {};
        expenses.forEach(e => {
            const cat = e.categories?.name || 'Other';
            categoryStats[cat] = (categoryStats[cat] || 0) + Number(e.amount);
        });

        // Find top category
        const topCategory = Object.entries(categoryStats)
            .sort(([, a], [, b]) => b - a)[0];

        // Weekend vs weekday
        const weekendDays = [0, 6];
        let weekendTotal = 0, weekdayTotal = 0;
        let weekendCount = 0, weekdayCount = 0;

        expenses.forEach(e => {
            const day = new Date(e.expense_date).getDay();
            if (weekendDays.includes(day)) {
                weekendTotal += Number(e.amount);
                weekendCount++;
            } else {
                weekdayTotal += Number(e.amount);
                weekdayCount++;
            }
        });

        const weekendAvg = weekendCount > 0 ? weekendTotal / weekendCount : 0;
        const weekdayAvg = weekdayCount > 0 ? weekdayTotal / weekdayCount : 0;

        // Generate insights using AI
        const GROQ_API_KEY = Deno.env.get('GROK_API');
        if (!GROQ_API_KEY) {
            throw new Error("GROK_API not set");
        }

        const statsContext = {
            totalSpent,
            avgPerExpense,
            topCategory: topCategory ? { name: topCategory[0], amount: topCategory[1] } : null,
            weekendAvg,
            weekdayAvg,
            weekendVsWeekdayRatio: weekdayAvg > 0 ? ((weekendAvg / weekdayAvg - 1) * 100).toFixed(1) : 0,
            expenseCount: expenses.length,
            categoryBreakdown: categoryStats,
            recentExpenses: expenses.slice(0, 10).map(e => ({
                amount: e.amount,
                category: e.categories?.name,
                date: e.expense_date
            }))
        };

        const prompt = `Based on this spending data, generate 3-5 actionable and friendly insights. Be specific with numbers.

Data:
${JSON.stringify(statsContext, null, 2)}

Return a JSON array of insights:
[
  {"type": "spending_pattern", "text": "insight text", "icon": "emoji"},
  ...
]

Types: spending_pattern, saving_tip, category_alert, trend, achievement
Use relevant emojis. Keep insights conversational and helpful.`;

        const groqResp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: prompt }],
                temperature: 0.7
            })
        });

        let insights = [];

        if (groqResp.ok) {
            const groqData = await groqResp.json();
            const rawContent = groqData.choices?.[0]?.message?.content;
            const jsonStr = rawContent?.replace(/```json/g, '').replace(/```/g, '').trim();
            try {
                insights = JSON.parse(jsonStr);
            } catch (e) {
                console.error("Failed to parse AI insights:", rawContent);
                // Fallback insights
                insights = [
                    {
                        type: 'spending_pattern',
                        text: `Your top spending category is ${topCategory?.[0] || 'Unknown'} at ₹${topCategory?.[1]?.toFixed(0) || 0}`,
                        icon: '📊'
                    }
                ];
            }
        }

        // Add computed insights
        if (weekendAvg > weekdayAvg * 1.2) {
            insights.unshift({
                type: 'spending_pattern',
                text: `You spend ${((weekendAvg / weekdayAvg - 1) * 100).toFixed(0)}% more on weekends compared to weekdays.`,
                icon: '📅'
            });
        }

        // Save insights to database
        for (const insight of insights) {
            await supabaseClient.from('ai_insights').insert({
                user_id: user.id,
                insight_type: insight.type,
                insight_text: insight.text,
                insight_data: insight
            });
        }

        return new Response(JSON.stringify({
            insights,
            stats: statsContext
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
