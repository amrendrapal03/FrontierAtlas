async function run() {
  const url = 'https://frontieratlas-backend.abhaypaul058.workers.dev/api/v1/research-papers?page=1&sort=trending&period=all';
  for (let i = 0; i < 5; i++) {
    const s = performance.now();
    const res = await fetch(url + '&cachebust=' + Math.random());
    const data = await res.json();
    const len = data?.data?.papers?.length || 0;
    console.log(`Request ${i + 1}: ${(performance.now() - s).toFixed(2)}ms (Papers: ${len})`);
  }
}
run();
