// Пингует /health API. Этот адрес не обращается к базе, поэтому Neon
// при этом засыпать не мешает (и не тратит бесплатные часы базы).
// Если API не ответил — сообщение в Telegram (секреты TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID,
// задаются `npx wrangler secret put ...`; без них просто пишет в лог).
export default {
  async scheduled(_event, env) {
    const started = Date.now();
    let problem = null;
    try {
      const res = await fetch(env.TARGET_URL, {
        headers: { "user-agent": "kt-keepalive" },
        signal: AbortSignal.timeout(60_000), // после сна Render просыпается до минуты
      });
      if (!res.ok) problem = `HTTP ${res.status}`;
    } catch (err) {
      problem = String(err);
    }

    const ms = Date.now() - started;
    console.log(problem ? `ping failed: ${problem}` : `ping ok за ${ms} мс`);
    if (problem && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text: `KT Platform API не отвечает\n${env.TARGET_URL}\n${problem} (${ms} мс)`,
        }),
      });
    }
  },
};
