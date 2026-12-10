import fs from 'node:fs';
import path from 'node:path';

const jobLabel = process.env.CI_JOB_LABEL || 'CI Job';
const logFile = process.env.CI_LOG_FILE || '';
const surefireDir = process.env.SUREFIRE_DIR || '';
const outputFile = process.env.AI_OUTPUT_FILE || '/tmp/ai-diagnosis.md';
const token = process.env.GITHUB_TOKEN;

function collectErrorExcerpt() {
  const chunks = [];

  // 1. Ưu tiên đọc chi tiết báo cáo lỗi test từ Maven Surefire (chứa đúng dòng assertion bị fail)
  if (surefireDir && fs.existsSync(surefireDir)) {
    const files = fs.readdirSync(surefireDir).filter((f) => f.endsWith('.txt'));
    for (const file of files) {
      const content = fs.readFileSync(path.join(surefireDir, file), 'utf8');
      if (content.includes('FAILURE!') || content.includes('ERROR!')) {
        chunks.push(`=== Surefire Report: ${file} ===\n${content.slice(0, 4000)}`);
      }
    }
  }

  // 2. Lấy 120 dòng cuối của log build/test
  if (logFile && fs.existsSync(logFile)) {
    const lines = fs.readFileSync(logFile, 'utf8').split(/\r?\n/);
    const tail = lines.slice(-120).join('\n');
    chunks.push(`=== Tail Build/Test Log ===\n${tail}`);
  }

  const combined = chunks.join('\n\n').trim();
  // Giới hạn dung lượng gửi lên GitHub Models free tier (~6000 ký tự)
  return combined.slice(-6000) || 'Không tìm thấy nội dung log lỗi.';
}

async function main() {
  const excerpt = collectErrorExcerpt();

  if (!token) {
    console.log('Thiếu GITHUB_TOKEN, bỏ qua bước phân tích AI.');
    return;
  }

  const systemPrompt = [
    'Bạn là trợ lý kỹ thuật CI/CD cho đồ án sinh viên Java Spring Boot 3 + React/Vite/TypeScript.',
    'Hãy phân tích log lỗi CI và trả lời NGẮN GỌN, RÕ RÀNG bằng TIẾNG VIỆT theo đúng 3 mục Markdown:',
    '### 1. Bước / Test bị lỗi',
    '### 2. Nguyên nhân gốc rễ',
    '### 3. Gợi ý file & cách sửa cụ thể',
    'Không bịa thông tin ngoài log; nếu thấy tên file/class/hàm bị lỗi thì nêu chính xác.',
  ].join(' ');

  const res = await fetch('https://models.github.ai/inference/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model: 'openai/gpt-4o-mini',
      temperature: 0.2,
      max_tokens: 900,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Job bị lỗi: ${jobLabel}\n\nDưới đây là log lỗi CI:\n\`\`\`\n${excerpt}\n\`\`\``,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`GitHub Models API error (${res.status}): ${errText}`);
    return;
  }

  const data = await res.json();
  const advice = data?.choices?.[0]?.message?.content?.trim();
  if (!advice) {
    console.error('AI không trả về nội dung phân tích.');
    return;
  }

  const report = [
    `## 🤖 AI Chẩn Đoán Lỗi CI — ${jobLabel}`,
    '',
    advice,
    '',
    '---',
    '_Phân tích tự động bởi GitHub Models (`openai/gpt-4o-mini`) khi CI thất bại._',
  ].join('\n');

  fs.writeFileSync(outputFile, report, 'utf8');

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`, 'utf8');
  }

  console.log('Đã tạo báo cáo phân tích lỗi CI bằng AI thành công.');
}

main().catch((err) => {
  console.error('Lỗi khi chạy AI diagnose:', err);
});
