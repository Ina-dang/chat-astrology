import { report } from './feedback.mjs';

try {
  await report(process.argv.includes('--comments'));
} catch {
  console.error('피드백을 조회하지 못했어요. 나답서 운영 프로젝트의 비공개 저장소 연결을 확인해 주세요.');
  process.exitCode = 1;
}
