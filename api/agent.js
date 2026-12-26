// Backend: keeps the API key secret and runs each agent "tool"
const MODELS = [process.env.GEMINI_MODEL, "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"].filter(Boolean);

const JSON_TASKS = {
  analyze: (d) => `You are a career coach for students in India. Read the attached resume (and target role: "${d.role || "not given"}").
Return JSON: {"name":"","skills":[""],"readiness":0-100,"jobs":[{"title":"","match":0-100,"missing":[""]}],"gaps":[{"topic":"","why":""}],"tips":[""]}
Give 4 suitable fresher job roles, 5 skill gaps ordered by importance, 3 resume tips.`,
  decide: (d) => `You are an autonomous learning agent. Student state: ${JSON.stringify(d.state)}.
Choose the single best next step. Rules: a topic is mastered at score >= 70. For an unmastered topic with no lesson yet, choose "lesson"; after a lesson choose "quiz"; after a low score choose "lesson" again. Choose "done" only if all are mastered.
Return JSON: {"action":"lesson|quiz|done","topic":"exact topic name","reason":"one short sentence"}`,
  quiz: (d) => `Create 5 multiple choice questions on "${d.topic}" for a job seeker. Difficulty: ${d.level || "medium"}. New questions each time.
Return JSON: {"questions":[{"q":"","options":["","","",""],"answer":0,"why":""}]}`,
};

const TOOLS = {
  ats: "Score the attached resume for ATS out of 100 against this job description. List missing keywords and exact fixes",
  interview: "Act as a strict but kind interviewer for the role given. If there is an answer, rate it out of 10 and improve it. Then ask exactly ONE next question",
  company: "Give a placement preparation guide for this company: typical rounds, topics, sample questions. Say that patterns change and must be verified",
  roadmap: "Make a week by week learning roadmap with free resources and a mini project each week",
  planner: "Make a realistic day by day study timetable",
  coding: "Give one coding interview problem on this topic with examples and hints. Put the solution last",
  review: "Review this code: bugs, complexity and an improved version",
  projects: "Suggest 5 portfolio projects with stack and key features",
  cover: "Write a short cover letter using only the facts given; use [brackets] for unknowns",
  linkedin: "Write 3 LinkedIn headlines and an About section using only the facts given",
  email: "Write a polite referral request email",
  gd: "Give a group discussion topic with points for, against and a closing statement",
  cards: "Make 10 revision flashcards as Q and A",
};

const TEXT_TASKS = {
  tool: (d) => `${TOOLS[d.tool] || "Help the student"}.\nStudent's skills: ${d.skills || "unknown"}\nStudent input:\n${d.input}`,
  lesson: (d) => `Teach "${d.topic}" to a college student in under 250 words: simple idea, one example, 3 key points. ${d.retry ? "They failed the quiz, so explain it a different, easier way." : ""}`,
  notes: () => `Turn the attached notes into short exam revision notes: key definitions, important points, 5 likely exam questions with short answers.`,
  chat: (d) => `You are an exam preparation tutor. Answer clearly and briefly, in the student's language.\nConversation:\n${d.history}`,
};

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "GEMINI_API_KEY is not set in Vercel" });

  const { task, data = {}, file } = req.body || {};
  const isJson = Object.hasOwn(JSON_TASKS, task);
  const build = isJson ? JSON_TASKS[task] : TEXT_TASKS[task];
  if (typeof build !== "function") return res.status(400).json({ error: "Unknown task" });

  if (JSON.stringify(data).length > 30000) return res.status(400).json({ error: "Input is too long" });
  const parts = [{ text: build(data) }];
  if (file) parts.push({ inline_data: { mime_type: file.type, data: file.data } });

  let lastError = "AI request failed";
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: isJson ? { responseMimeType: "application/json" } : {},
        }),
      });
      const out = await r.json();
      if (!r.ok) { lastError = out.error?.message || lastError; continue; }
      const text = out.candidates[0].content.parts.map((p) => p.text || "").join("");
      return res.status(200).json({ result: isJson ? JSON.parse(text) : text });
    } catch (e) {
      lastError = e.message;
    }
  }
  res.status(502).json({ error: lastError });
};
