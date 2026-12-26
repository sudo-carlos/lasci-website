/* Prepare a temporary same-origin local browser audit without real Firebase access.
 * Run from the site's root, then serve it on localhost. Do not publish generated pages. */
const fs=require('node:fs'),p=require('node:path');
const dir=p.resolve(process.argv[2]||process.cwd()),clean=process.argv.includes('--clean');
const files=['__qa_game.html','__qa_cloud.js','__qa_harness.html'];
if(clean){for(const f of files)fs.rmSync(p.join(dir,f),{force:true});process.exit(0)}
const source=fs.readFileSync(p.join(dir,'jogo-nereida.html'),'utf8');
const game=source.replace('<script src="fluid-rpg-firebase-config.js" defer></script>','').replace('<script src="fluid-rpg-cloud.js" defer></script>','<script src="fluid-rpg-cloud.js" defer></script><script src="__qa_cloud.js" defer></script>');
if(game.includes('src="fluid-rpg-firebase-config.js"')||!game.includes('src="__qa_cloud.js"'))throw Error('Unable to isolate Firebase configuration');
for(const f of files)if(fs.existsSync(p.join(dir,f)))throw Error('Refusing to overwrite '+f);
fs.writeFileSync(p.join(dir,files[0]),game);
fs.copyFileSync(p.join(__dirname,'mock-cloud.js'),p.join(dir,files[1]));
fs.copyFileSync(p.join(__dirname,'harness.html'),p.join(dir,files[2]));
console.log('Local audit prepared: open /__qa_harness.html and click Run local audit. Remove with --clean.');
