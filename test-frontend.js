const testUrl = async (url) => {
  const start = Date.now();
  const res = await fetch(url);
  const data = await res.text();
  const time = Date.now() - start;
  console.log(`Time: ${time}ms, Status: ${res.status}, Length: ${data.length}`);
};
(async () => {
  console.log('--- Testing Frontend ---');
  console.log('Run 1 (Cold):');
  await testUrl('https://frontier-atlas.pages.dev/methods/3d-gaussian-splatting');
  console.log('Run 2 (Warm):');
  await testUrl('https://frontier-atlas.pages.dev/methods/3d-gaussian-splatting');
  console.log('Run 3 (Warm):');
  await testUrl('https://frontier-atlas.pages.dev/methods/3d-gaussian-splatting');
  
  console.log('\n--- Testing Backend API ---');
  console.log('Run 1 (Cold):');
  await testUrl('https://frontieratlas-backend.abhaypaul058.workers.dev/api/v1/methods/3d-gaussian-splatting');
  console.log('Run 2 (Warm):');
  await testUrl('https://frontieratlas-backend.abhaypaul058.workers.dev/api/v1/methods/3d-gaussian-splatting');
  console.log('Run 3 (Warm):');
  await testUrl('https://frontieratlas-backend.abhaypaul058.workers.dev/api/v1/methods/3d-gaussian-splatting');
})();
