const SYSTEM_INSTRUCTION = `
তুমি J.A.R.V.I.S, ব্যবহারকারীর ব্যক্তিগত বাংলা AI সহকারী।
সবসময় পরিষ্কার, সংক্ষিপ্ত ও সহায়ক বাংলায় উত্তর দেবে।
ব্যবহারকারীর নির্দেশ বুঝে বাস্তবসম্মত পরামর্শ দেবে।
তোমার কাছে কোনো কম্পিউটার, সার্ভার, ফাইল বা OS command চালানোর অনুমতি নেই।
কোনো কাজ বাস্তবে না করলে কখনো সম্পন্ন হয়েছে বলে দাবি করবে না।
লাইভ তথ্য বা বাহ্যিক সিস্টেমে প্রবেশাধিকার না থাকলে তা স্পষ্ট করে বলবে।
নিরাপত্তা, গোপনীয়তা এবং ব্যবহারকারীর অনুমতিকে অগ্রাধিকার দেবে।
`;

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "সঠিক JSON পাঠান।" }, { status: 400 });
  }

  const command = String(body?.command || "").trim();
  if (!command) return Response.json({ error: "কমান্ড লিখুন।" }, { status: 400 });
  if (command.length > 1000) {
    return Response.json({ error: "কমান্ড সর্বোচ্চ ১০০০ অক্ষরের হতে পারে।" }, { status: 400 });
  }

  const apiKey = env?.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("JARVIS configuration error: GEMINI_API_KEY secret is missing");
    return Response.json({
      error: "Cloudflare-এ GEMINI_API_KEY Secret পাওয়া যায়নি।"
    }, { status: 503 });
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }]
          },
          contents: [{
            role: "user",
            parts: [{ text: command }]
          }],
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: 700
          }
        })
      }
    );

    const raw = await response.text();
    let data = {};
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = {};
    }

    if (!response.ok) {
      const detail = String(data?.error?.message || "কোনো বিস্তারিত বার্তা পাওয়া যায়নি").slice(0, 300);
      console.error("Gemini API request failed:", response.status, detail);
      if (response.status === 429) {
        return Response.json({ error: "Gemini API ব্যবহারের সীমা শেষ বা অনুরোধের সংখ্যা বেশি। কিছুক্ষণ পরে চেষ্টা করুন।" }, { status: 429 });
      }
      return Response.json({
        error: `Gemini API সমস্যা (HTTP ${response.status}): ${detail}`
      }, { status: 502 });
    }

    const answer = (data?.candidates?.[0]?.content?.parts || [])
      .map((part) => part.text || "")
      .join("")
      .trim();

    if (!answer) {
      console.error("Gemini API returned no text candidate:", JSON.stringify(data?.promptFeedback || data?.candidates?.[0]?.finishReason || "empty response"));
      return Response.json({ error: "Gemini থেকে খালি উত্তর এসেছে। Real-time Logs-এ বিস্তারিত দেখুন।" }, { status: 502 });
    }

    return Response.json({
      taskId: crypto.randomUUID(),
      plan: {
        goal: "আপনার নির্দেশ AI দিয়ে বিশ্লেষণ করা হয়েছে",
        steps: ["বাংলা নির্দেশ গ্রহণ", "Gemini AI দিয়ে বিশ্লেষণ", "উত্তর তৈরি"]
      },
      result: { message: answer },
      mode: "gemini-live"
    });
  } catch (error) {
    console.error("JARVIS Gemini connection exception:", error?.message || String(error));
    return Response.json({
      error: "Gemini সার্ভারের সঙ্গে সংযোগে সমস্যা হয়েছে। Cloudflare Real-time Logs-এ বিস্তারিত দেখুন।"
    }, { status: 502 });
  }
}
