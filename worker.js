const { Worker } = require("bullmq");
const { spawn } = require("child_process");
const Redis = require("ioredis");
require("dotenv").config();

const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: Number(process.env.REDIS_PORT),
  password: process.env.REDIS_PASSWORD,
});

const worker = new Worker(
  "aiQueue",
  async (job) => {
    console.log("🟦 Job nhận:", job.id);

    return await runPython(job);
  },
  {
    concurrency: 1, // chỉ chạy 1 AI job mỗi server
    connection: {
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT),
      password: process.env.REDIS_PASSWORD,
    },
  }
);

function runPython(job) {
  return new Promise(async (resolve, reject) => {
    const { stderr, stdout, channel, pid } = spawn("python3", [
      "index.py",
      JSON.stringify(job.data),
    ]);

    console.log("🐍 Python started for job", job.id);

    stdout.on("data", (d) => console.log(`PY[${job.id}]:`, d.toString()));
    stderr.on("data", (d) => console.error(`PY-ERR[${job.id}]:`, d.toString()));

    // CHECK STOP FLAG
    const interval = setInterval(async () => {
      const stop = await redis.get(`stop:${job.id}`);
      if (stop) {
        console.log(`🟥 Stop flag detected → killing python (${job.id})`);
        py.kill("SIGTERM");
        clearInterval(interval);
        await redis.del(`stop:${job.id}`);
        return resolve({ stopped: true });
      }
    }, 1000);

    py.on("close", (code) => {
      clearInterval(interval);

      if (code === 0) {
        resolve({ success: true });
      } else {
        reject(new Error("Python crashed or stopped"));
      }
    });
  });
}
