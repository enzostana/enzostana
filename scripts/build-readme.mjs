import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, unlinkSync, readdirSync } from 'node:fs';

if (!process.env.GITHUB_TOKEN) {
  throw new Error('GITHUB_TOKEN is required to generate real profile statistics.');
}

function render(source, output, assets) {
  if (existsSync(assets)) {
    for (const file of readdirSync(assets).filter(name => name.endsWith('.svg'))) {
      unlinkSync(`${assets}/${file}`);
    }
  }
  const build = spawnSync('npx', [
    '--yes', 'readme-aura@1.0.20', 'build',
    '--source', source, '--output', output, '--assets', assets,
    '--github-user', 'enzostana',
  ], { encoding: 'utf8' });
  process.stdout.write(build.stdout || '');
  process.stderr.write(build.stderr || '');
  if (build.error || build.status !== 0 || /mock (?:repo )?data/i.test((build.stdout || '') + (build.stderr || ''))) {
    throw new Error('README generation failed or returned sample statistics; generated files will not be published.');
  }
  for (const file of readdirSync(assets).filter(name => name.endsWith('.svg'))) {
    const path = `${assets}/${file}`;
    writeFileSync(path, readFileSync(path, 'utf8').replace(/[ \t]+$/gm, ''));
  }
}

render('README.source.md', 'README.md', '.github/assets');

// Derive compact cards from the same source so content stays consistent.
const source = readFileSync('README.source.md', 'utf8');
const blocks = [...source.matchAll(/```aura width=860[^\n]*\n([\s\S]*?)```/g)].map(match => match[0]);
if (blocks.length !== 3) throw new Error('Expected a header, statistics card and tech stack card.');
const mobile = blocks.map((block, index) => {
  block = block.replaceAll('width=860', 'width=430').replaceAll('width="860"', 'width="430"');
  if (index === 0) {
    block = block.replace('left: 48, top: 52, width: 96, height: 96', 'left: 24, top: 52, width: 72, height: 72')
      .replace('borderRadius: 48', 'borderRadius: 36')
      .replace('width={88} height={88}', 'width={64} height={64}')
      .replace('borderRadius: 44', 'borderRadius: 32')
      .replace('marginLeft:168', 'marginLeft:112, marginRight:24')
      .replace('fontSize:38', 'fontSize:28')
      .replace('fontSize:15', 'fontSize:14');
  } else if (index === 2) {
    block = block.replaceAll('height=390', 'height=634').replaceAll('height="390"', 'height="634"')
      .replaceAll('cy="355"', 'cy="590"').replaceAll('cy="365"', 'cy="600"')
      .replaceAll('cy="375"', 'cy="610"').replaceAll('cy="220"', 'cy="340"')
      .replace("padding: '20px 32px'", "padding: '20px 24px'")
      .replace("display:'flex', alignItems:'center', gap:16", "display:'flex', flexDirection:'column', alignItems:'flex-start', gap:6")
      .replace('width:132, flexShrink:0', "width:'auto'")
      .replace("display:'flex', flex:1, flexWrap:'wrap', gap:7", "display:'flex', flexWrap:'wrap', gap:6")
      .replaceAll('fontSize:10', 'fontSize:11').replaceAll('fontSize:12, fontWeight:600', 'fontSize:13, fontWeight:600');
  }
  return block;
}).join('\n\n');
writeFileSync('.readme-mobile.source.md', mobile);
try {
  render('.readme-mobile.source.md', '.readme-mobile.md', '.github/assets/mobile');
  const mobileImages = [...readFileSync('.readme-mobile.md', 'utf8').matchAll(/!\[[^\]]+\]\(([^ ]+) "[^"]+"\)/g)].map(match => match[1]);
  const descriptions = [
    'Enzo Sá — Data Engineer at @Prefeitura do Rio. Python, SQL, dbt, BigQuery, Prefect, GCP e Docker.',
    'Estatísticas do GitHub: repositórios públicos, estrelas recebidas e commits no histórico dos repositórios.',
    'Tecnologias — Linguagens: Python e SQL; Eng. de Dados: dbt, Prefect, Pandas, Recce e Jinja; Banco de Dados: BigQuery, PostgreSQL e Redis; Cloud: GCP, Cloud Storage e Cloud Scheduler; DevOps e Infra: Docker, Docker Swarm, Linux, Git, GitHub Actions, Nginx e Zabbix; Backend: FastAPI e REST APIs; Qualidade: Pytest, Ruff, SQLFluff, Gitleaks, pip-audit e uv; Analytics: Looker Studio; IA e MLOps: YOLO e Local LLMs.',
  ];
  let readme = readFileSync('README.md', 'utf8');
  let index = 0;
  readme = readme.replace(/!\[[^\]]+\]\(([^ ]+) "[^"]+"\)/g, (_, desktop) => {
    const i = index++;
    return `<p>\n<picture>\n  <source media="(max-width: 600px)" srcset="${mobileImages[i]}">\n  <img src="${desktop}" width="860" alt="${descriptions[i]}">\n</picture>\n</p>`;
  });
  for (const [offset, label] of ['LinkedIn', 'Instagram', 'E-mail'].entries()) {
    readme = readme.replaceAll(`<img src="./.github/assets/readme-aura-component-${offset + 3}-`, `<img alt="${label}" src="./.github/assets/readme-aura-component-${offset + 3}-`);
  }
  writeFileSync('README.md', readme);
} finally {
  for (const temporary of ['.readme-mobile.source.md', '.readme-mobile.md']) {
    try { unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}
