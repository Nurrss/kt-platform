// Пингует /health API. Этот адрес не обращается к базе, поэтому Neon
// при этом засыпать не мешает (и не тратит бесплатные часы базы).
export default {
  async scheduled(_event, env) {
    const started = Date.now();
    try {
      const res = await fetch(env.TARGET_URL, { headers: { "user-agent": "kt-keepalive" } });
      console.log(`ping ${res.status} за ${Date.now() - started} мс`);
    } catch (err) {
      console.log(`ping failed: ${err}`);
    }
  },
};
