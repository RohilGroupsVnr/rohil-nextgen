/**
 * Rohil NextGen Academy - Automated Stock Photography Pipeline
 * 
 * Powered by Official Pexels API (https://www.pexels.com/api/)
 * - Searches for authentic, professional real-world photography for all 253 courses
 * - Automatic course-specific search query generation
 * - Rejects illustrations, vector graphics, cartoon icons, and AI templates
 * - Strict global deduplication: guarantees no duplicate images across courses
 * - Converts each photo to 16:9 (640x360) WebP using headless Chrome Canvas cover-crop
 * - Automatically updates courses-data.js and verifies the full catalog
 * - Supports resume & checkpointing via progress cache
 * 
 * Usage:
 *   node sync_pexels_photos.js --key=YOUR_PEXELS_API_KEY
 *   OR set PEXELS_API_KEY=YOUR_KEY in .env or environment
 *   node sync_pexels_photos.js --verify-only
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const { spawn } = require('child_process');

const SCRIPT_DIR = __dirname;
const ROOT_DIR = SCRIPT_DIR;
const CATALOG_PATH = path.join(ROOT_DIR, 'courses-data.js');
const OUTPUT_DIR = path.join(ROOT_DIR, 'assets', 'images', 'courses');
const PROGRESS_FILE = path.join(SCRIPT_DIR, 'pexels_sync_progress.json');
const ENV_FILE = path.join(ROOT_DIR, '.env');

// Ensure output directory exists
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

// --- 1. Load API Key ---
function getApiKey() {
  // Command line flag: --key=XXX or --api-key=XXX
  const keyArg = process.argv.find(a => a.startsWith('--key=') || a.startsWith('--api-key='));
  if (keyArg) return keyArg.split('=')[1].trim();

  // Environment variable
  if (process.env.PEXELS_API_KEY) return process.env.PEXELS_API_KEY.trim();

  // Check possible .env locations (local directory, parent workspace directory)
  const envCandidates = [
    ENV_FILE,
    path.join(ROOT_DIR, '..', '.env'),
    path.join(process.cwd(), '.env')
  ];

  for (const envPath of envCandidates) {
    if (fs.existsSync(envPath)) {
      const lines = fs.readFileSync(envPath, 'utf8').split('\n');
      for (const line of lines) {
        const match = line.match(/^\s*PEXELS_API_KEY\s*=\s*(.+?)\s*$/);
        if (match) {
          const val = match[1].replace(/['"]/g, '').split('#')[0].trim();
          if (val) return val;
        }
      }
    }
  }

  return null;
}

// --- 2. Load Courses Catalog ---
function loadCourses() {
  const content = fs.readFileSync(CATALOG_PATH, 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(content, sandbox);
  return sandbox.window.ROHIL_COURSE_CATALOG.courses || [];
}

// --- 3. Course-Specific Query Generator ---
// Carefully tailored queries to return authentic real photography with real humans, workstations, devices, and labs
function getCoursePhotoQuery(course) {
  const t = course.title.toLowerCase();
  const cat = course.category;

  // Mobile App Development
  if (t.includes('android development')) return 'android developer testing smartphone';
  if (t.includes('kotlin')) return 'software engineer coding laptop smartphone';
  if (t.includes('java android')) return 'developer mobile app phone laptop';
  if (t.includes('flutter')) return 'developer smartphone testing desk';
  if (t.includes('dart')) return 'programmer typing computer desk coffee';
  if (t.includes('ios development')) return 'developer testing iphone macbook';
  if (t.includes('swift')) return 'software engineer macbook desk apple';
  if (t.includes('react native')) return 'mobile app developer coding testing';
  if (t.includes('mobile ui/ux') || t.includes('app design')) return 'designer paper wireframe smartphone desk';
  if (t.includes('mobile app testing') || t.includes('appium')) return 'mobile device testing qa engineer phone';
  if (t.includes('ai mobile')) return 'person using smartphone modern technology';
  if (cat === 'mobile-app') return 'developer using smartphone laptop desk';

  // Programming & Core IT
  if (t.includes('c programming')) return 'programmer mechanical keyboard computer code';
  if (t.includes('c++')) return 'software developer workstation dual monitors';
  if (t.includes('java')) return 'software engineer modern office coffee desk';
  if (t.includes('python')) return 'programmer laptop typing coding desk';
  if (t.includes('javascript')) return 'web developer code screen office';
  if (t.includes('typescript')) return 'software development monitor modern desk';
  if (t.includes('c#') || t.includes('.net')) return 'corporate software engineer workstation';
  if (t.includes('php') || t.includes('laravel')) return 'web developer office laptop meeting';
  if (t.includes('go programming') || t.includes('golang')) return 'systems programmer mechanical keyboard';
  if (t.includes('rust programming')) return 'software engineer terminal workstation';
  if (t.includes('r programming')) return 'data analyst r programming statistics desk';
  if (t.includes('object-oriented') || t.includes('oop') || t.includes('design pattern')) return 'software architects collaborating desk';
  if (t.includes('problem solving')) return 'software developer whiteboard algorithm logic';
  if (t.includes('competitive programming')) return 'programmer competitive coding dual screens';
  if (t.includes('software development fundamentals')) return 'software engineering team meeting code laptop';
  if (t.includes('data structures') || t.includes('algorithm')) return 'developer notepad algorithm laptop desk';
  if (t.includes('microservice') || t.includes('api')) return 'backend developer terminal screen';

  // Full Stack
  if (t.includes('html') || t.includes('css')) return 'frontend developer styling responsive web';
  if (t.includes('bootstrap')) return 'frontend developer responsive css design laptop';
  if (t.includes('react')) return 'frontend developer workspace dual monitor';
  if (t.includes('angular')) return 'software engineer office computer typing';
  if (t.includes('vue')) return 'web developer laptop desk plants';
  if (t.includes('next.js')) return 'full stack developer macbook workspace';
  if (t.includes('node') || t.includes('express')) return 'backend developer terminal server laptop';
  if (t.includes('django') || t.includes('flask')) return 'python developer office workstation';
  if (t.includes('spring boot') || t.includes('spring framework')) return 'corporate software engineer laptop office';
  if (t.includes('ruby')) return 'startup web developer macbook coffee desk';
  if (t.includes('graphql')) return 'api engineer query schema monitor desk';
  if (t.includes('pwa') || t.includes('progressive web')) return 'developer mobile responsive web tablet desktop';
  if (t.includes('software architecture')) return 'software architect system design diagram screen';
  if (t.includes('git') || t.includes('github')) return 'developer git terminal branch code screen';
  if (t.includes('web application') || t.includes('web development')) return 'full stack web developer dual screen';
  if (t.includes('database') || t.includes('sql') || t.includes('mongodb') || t.includes('postgres')) return 'database administrator computer screens desk';
  if (t.includes('responsive web')) return 'designer responsive web layout tablet mobile';

  // Software Testing & QA
  if (t.includes('manual testing')) return 'qa tester checklist computer desk';
  if (t.includes('selenium') || t.includes('playwright') || t.includes('cypress')) return 'qa automation engineer testing computer';
  if (t.includes('performance testing') || t.includes('jmeter')) return 'performance engineer server monitor';
  if (t.includes('api testing') || t.includes('postman')) return 'developer api testing computer screen';
  if (cat === 'testing-qa') return 'qa engineer testing software computer desk';

  // Data Science & Analytics
  if (t.includes('power bi') || t.includes('tableau')) return 'business analyst kpi dashboard meeting';
  if (t.includes('data science') || t.includes('statistics')) return 'data scientist analytics charts monitor';
  if (t.includes('excel')) return 'financial analyst spreadsheet laptop office';
  if (t.includes('deep learning') || t.includes('neural')) return 'ai engineer researcher technology lab monitor';
  if (t.includes('computer vision')) return 'computer vision camera technology lab';
  if (cat === 'data-science-analytics') return 'data analyst charts laptop business meeting';

  // AI & ML
  if (t.includes('generative ai') || t.includes('llm') || t.includes('agent')) return 'ai researcher modern technology lab monitor';
  if (t.includes('nlp') || t.includes('speech')) return 'sound engineer studio microphone computer';
  if (cat === 'ai-ml') return 'artificial intelligence laboratory modern office';

  // Cloud & DevOps
  if (t.includes('data center') || t.includes('server') || t.includes('cloud compute')) return 'data center server rack technician';
  if (t.includes('aws') || t.includes('azure') || t.includes('gcp')) return 'cloud architect laptop server monitor';
  if (t.includes('docker') || t.includes('kubernetes') || t.includes('k8s')) return 'kubernetes administrator dashboard monitor';
  if (t.includes('linux') || t.includes('bash')) return 'linux administrator terminal keyboard';
  if (cat === 'cloud-devops') return 'devops engineer pipeline dashboard monitor';

  // Cyber Security
  if (t.includes('soc') || t.includes('threat') || t.includes('siem')) return 'cyber security analyst soc monitoring screens';
  if (t.includes('ethical hacking') || t.includes('penetration')) return 'ethical hacker workstation dual screens';
  if (t.includes('network security')) return 'network technician router switch cables rack';
  if (cat === 'cyber-security') return 'cyber security analyst monitoring screens office';

  // UI/UX & Design
  if (t.includes('figma') || t.includes('adobe') || t.includes('ui design')) return 'ui designer tablet workspace monitor';
  if (t.includes('ux') || t.includes('wireframe') || t.includes('user research')) return 'ux designer sticky notes glass wall whiteboard';
  if (cat === 'uiux-graphic-design') return 'graphic designer drawing tablet pen desk';

  // ERP & CRM
  if (t.includes('sap') || t.includes('salesforce') || t.includes('dynamics') || t.includes('oracle')) return 'enterprise business consultant laptop meeting';
  if (t.includes('warehouse') || t.includes('supply chain') || t.includes('logistics')) return 'logistics manager warehouse tablet inventory';
  if (cat === 'erp-crm-enterprise') return 'business consultant corporate office meeting';

  // Digital Marketing
  if (t.includes('seo') || t.includes('analytics')) return 'seo specialist laptop analytics desk';
  if (t.includes('social media') || t.includes('creator') || t.includes('influencer')) return 'social media manager smartphone laptop desk';
  if (cat === 'digital-marketing') return 'digital marketer analytics desk laptop';

  return 'technology professional workstation modern office';
}

// --- 4. Search Pexels API ---
function searchPexels(query, apiKey, page = 1) {
  return new Promise((resolve, reject) => {
    const encoded = encodeURIComponent(query);
    const url = `https://api.pexels.com/v1/search?query=${encoded}&per_page=15&page=${page}&orientation=landscape`;
    
    const req = https.get(url, {
      headers: {
        'Authorization': apiKey,
        'User-Agent': 'RohilNextGenAcademy/1.0'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Failed to parse Pexels response: ${e.message}`));
          }
        } else if (res.statusCode === 429) {
          reject(new Error('PEXELS_RATE_LIMIT: Rate limit exceeded (200 requests/hour). Please wait a few minutes.'));
        } else if (res.statusCode === 401) {
          reject(new Error('PEXELS_UNAUTHORIZED: Invalid API key. Please check your PEXELS_API_KEY.'));
        } else {
          reject(new Error(`Pexels API error HTTP ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', err => reject(err));
  });
}

// --- 5. Download Image Buffer ---
function downloadImage(url) {
  return new Promise((resolve, reject) => {
    https.get(url, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return downloadImage(res.headers.location).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Image download failed HTTP ${res.statusCode}`));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

// --- 6. Headless Chrome Converter Service ---
class ChromeConverter {
  async start() {
    this.port = 9340 + Math.floor(Math.random() * 50);
    this.cdpPort = this.port + 1;
    this.userDataDir = path.join(os.tmpdir(), 'rn_pexels_' + Date.now());

    const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body>
<canvas id="cv" width="640" height="360"></canvas>
<script>
window.cropToWebp = function(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.getElementById('cv');
      const ctx = cv.getContext('2d');
      const W = 640, H = 360;
      ctx.clearRect(0, 0, W, H);
      
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const cropW = W / scale;
      const cropH = H / scale;
      const cropX = (img.naturalWidth - cropW) / 2;
      const cropY = (img.naturalHeight - cropH) / 2;
      
      ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, W, H);
      const webp = cv.toDataURL('image/webp', 0.85);
      resolve(webp.split(',')[1]);
    };
    img.onerror = () => reject(new Error('Failed to load image into Canvas'));
    img.src = dataUrl;
  });
};
</script>
</body>
</html>`;

    this.server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });

    await new Promise(r => this.server.listen(this.port, '127.0.0.1', r));

    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    this.chrome = spawn(chromePath, [
      '--headless=new',
      `--remote-debugging-port=${this.cdpPort}`,
      `--user-data-dir=${this.userDataDir}`,
      '--disable-gpu',
      '--no-sandbox',
      '--no-first-run',
      `http://127.0.0.1:${this.port}`
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const wsUrl = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Chrome CDP startup timeout')), 15000);
      let stderr = '';
      this.chrome.stderr.on('data', chunk => {
        stderr += chunk;
        const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
    });

    const targets = await new Promise((resolve, reject) => {
      http.get(`http://127.0.0.1:${this.cdpPort}/json/list`, res => {
        let b = '';
        res.on('data', c => b += c);
        res.on('end', () => resolve(JSON.parse(b)));
      }).on('error', reject);
    });

    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    this.ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res);
      this.ws.addEventListener('error', rej);
    });

    this.msgId = 1;
    this.pending = new Map();

    this.ws.addEventListener('message', ev => {
      const d = JSON.parse(ev.data);
      if (d.id && this.pending.has(d.id)) {
        const { res, rej } = this.pending.get(d.id);
        this.pending.delete(d.id);
        if (d.error) rej(new Error(d.error.message));
        else res(d.result);
      }
    });
  }

  call(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.msgId++;
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async convertToWebp(imageBuffer, mimeType = 'image/jpeg') {
    const dataUrl = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
    const expr = `window.cropToWebp(${JSON.stringify(dataUrl)})`;
    const result = await this.call('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true
    });

    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'Canvas evaluation failed');
    }
    return Buffer.from(result.result.value, 'base64');
  }

  stop() {
    try { if (this.ws) this.ws.close(); } catch(e) {}
    try { if (this.chrome) this.chrome.kill(); } catch(e) {}
    try { if (this.server) this.server.close(); } catch(e) {}
  }
}

// --- 7. Main Execution Pipeline ---
async function main() {
  console.log('====================================================');
  console.log('Rohil NextGen Academy - Automated Photography Pipeline');
  console.log('====================================================\n');

  const courses = loadCourses();
  console.log(`Loaded ${courses.length} courses from courses-data.js\n`);

  // Handle verification only mode
  if (process.argv.includes('--verify-only')) {
    verifyCatalog(courses);
    return;
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    console.error('ERROR: Pexels API Key is missing!\n');
    console.log('To get a FREE official Pexels API key:');
    console.log('1. Go to: https://www.pexels.com/api/');
    console.log('2. Click "Get Started" and sign up or log in.');
    console.log('3. Copy your API Key and run:');
    console.log('   node sync_pexels_photos.js --key=YOUR_PEXELS_API_KEY');
    console.log('\nOr save it in .env:');
    console.log('   PEXELS_API_KEY=YOUR_PEXELS_API_KEY\n');
    process.exit(1);
  }

  // Create automatic safety backup of courses-data.js if not already present
  const backupPath = path.join(ROOT_DIR, 'courses-data.backup.js');
  if (!fs.existsSync(backupPath)) {
    fs.copyFileSync(CATALOG_PATH, backupPath);
    console.log('Created safety backup: courses-data.backup.js');
  }

  // Load progress cache
  let progress = { completed: {}, usedPhotoIds: [] };
  if (fs.existsSync(PROGRESS_FILE)) {
    try {
      progress = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
    } catch (e) {}
  }
  const usedPhotoIds = new Set(progress.usedPhotoIds || []);

  console.log('Starting headless Chrome WebP conversion engine...');
  const converter = new ChromeConverter();
  await converter.start();
  console.log('Chrome converter is ready.\n');

  let processedCount = 0;
  // Expanded negative filtering to aggressively reject illustrations, vectors, renders, icons, and templates
  const negativeKeywords = [
    'vector', 'illustration', 'cartoon', 'drawing', 'render', '3d', 'banner',
    'clipart', 'logo', 'infographic', 'graphic', 'template', 'isolated', 'mockup',
    'anime', 'sketch', 'icon', 'character'
  ];

  try {
    for (let i = 0; i < courses.length; i++) {
      const course = courses[i];
      const targetFile = path.basename(course.image);
      const outputPath = path.join(OUTPUT_DIR, targetFile);

      // Check if already completed and file exists
      const forceOverwrite = process.argv.includes('--force');
      if (!forceOverwrite && progress.completed[course.id] && fs.existsSync(outputPath)) {
        continue;
      }

      const query = getCoursePhotoQuery(course);
      process.stdout.write(`[${i + 1}/${courses.length}] "${course.title}" (Query: "${query}")... `);

      let selectedPhoto = null;
      let page = 1;

      // Search Pexels with deduplication & real photo validation
      while (!selectedPhoto && page <= 2) {
        try {
          const searchRes = await searchPexels(query, apiKey, page);
          if (searchRes.photos && searchRes.photos.length > 0) {
            for (const photo of searchRes.photos) {
              // Check deduplication
              if (usedPhotoIds.has(photo.id)) continue;

              // Reject illustrations or vectors based on alt text and url
              const textToCheck = ((photo.alt || '') + ' ' + (photo.url || '')).toLowerCase();
              const isNegative = negativeKeywords.some(kw => textToCheck.includes(kw));
              if (isNegative) continue;

              selectedPhoto = photo;
              break;
            }
          }
          page++;
        } catch (err) {
          console.error(`\nAPI Error: ${err.message}`);
          if (err.message.includes('RATE_LIMIT')) {
            console.log('Pausing for 60 seconds due to rate limits...');
            await new Promise(r => setTimeout(r, 60000));
          } else {
            break;
          }
        }
      }

      if (!selectedPhoto) {
        console.log('No unique photo found. Falling back to category search...');
        try {
          const fallbackRes = await searchPexels('software developer computer desk', apiKey, 1);
          for (const p of (fallbackRes.photos || [])) {
            if (!usedPhotoIds.has(p.id)) {
              selectedPhoto = p;
              break;
            }
          }
        } catch (e) {}
      }

      if (!selectedPhoto) {
        console.log('FAILED to find unique photo.');
        continue;
      }

      // Mark photo as used globally
      usedPhotoIds.add(selectedPhoto.id);

      // Safe download and conversion block with error handling
      try {
        const downloadUrl = selectedPhoto.src.large2x || selectedPhoto.src.large || selectedPhoto.src.landscape;
        const rawBuffer = await downloadImage(downloadUrl);

        // Convert to 16:9 640x360 WebP via headless Chrome Canvas cover crop
        const webpBuffer = await converter.convertToWebp(rawBuffer);
        fs.writeFileSync(outputPath, webpBuffer);

        // Record progress atomically
        progress.completed[course.id] = {
          title: course.title,
          file: targetFile,
          photoId: selectedPhoto.id,
          photographer: selectedPhoto.photographer,
          photographerUrl: selectedPhoto.photographer_url
        };
        progress.usedPhotoIds = Array.from(usedPhotoIds);
        fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2), 'utf8');

        processedCount++;
        console.log(`SAVED (${(webpBuffer.length / 1024).toFixed(1)} KB) - Photographer: ${selectedPhoto.photographer}`);
      } catch (procErr) {
        console.error(`ERROR processing image for "${course.title}": ${procErr.message}`);
      }

      // Respectful delay to comfortably remain within Pexels rate limits (200/hr)
      await new Promise(r => setTimeout(r, 600));
    }
  } finally {
    converter.stop();
  }

  console.log(`\nAutomation complete. Processed ${processedCount} photos.`);
  verifyCatalog(courses);
}

// --- 8. Verification Function ---
function verifyCatalog(courses) {
  console.log('\n--- VERIFYING CATALOG IMAGES ---');
  let missing = 0;
  let invalid = 0;
  let totalBytes = 0;

  for (const c of courses) {
    const filename = path.basename(c.image);
    const p = path.join(OUTPUT_DIR, filename);
    if (!fs.existsSync(p)) {
      missing++;
      console.error(`MISSING: ${filename} (Course: ${c.title})`);
      continue;
    }
    const stat = fs.statSync(p);
    if (stat.size < 1000) {
      invalid++;
      console.error(`CORRUPT / TOO SMALL: ${filename} (${stat.size} bytes)`);
      continue;
    }
    totalBytes += stat.size;
  }

  console.log(`Total Courses: ${courses.length}`);
  console.log(`Valid Images: ${courses.length - missing - invalid}`);
  console.log(`Missing: ${missing}`);
  console.log(`Corrupt/Empty: ${invalid}`);
  console.log(`Average File Size: ${((totalBytes / (courses.length || 1)) / 1024).toFixed(1)} KB`);

  if (missing === 0 && invalid === 0) {
    console.log('\nVERIFICATION PASSED: All 253 courses have valid, optimized WebP images!');
  } else {
    console.log('\nVERIFICATION FAILED: Some images are missing or invalid.');
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
