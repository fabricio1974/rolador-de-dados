// Monta a pasta www/ do APK só da Ficha de Personagem: a ficha vira a página inicial
// (index.html na raiz), com o parser de dados (js/logica.js) junto e sem o Rolador.
// Uso: node scripts/copiar-ficha.js  (o workflow .github/workflows/apk-ficha.yml chama este)
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const destino = path.join(raiz, 'www');
fs.rmSync(destino, { recursive: true, force: true });
const fora = [path.join(raiz, 'ficha', 'dados'), path.join(raiz, 'ficha', 'testes.js')];
fs.cpSync(path.join(raiz, 'ficha'), destino, { recursive: true, filter: (f) => !fora.includes(f) });
fs.mkdirSync(path.join(destino, 'js'));
fs.copyFileSync(path.join(raiz, 'js', 'logica.js'), path.join(destino, 'js', 'logica.js'));
const pagina = path.join(destino, 'index.html');
let html = fs.readFileSync(pagina, 'utf8');
if (!html.includes('../js/logica.js')) throw new Error('index.html da ficha não carrega ../js/logica.js');
html = html.replace(/\.\.\/js\/logica\.js/g, 'js/logica.js').replace(/<html([^>]*)>/, '<html$1 data-sozinha="1">');
if (/\.\.\//.test(html)) throw new Error('Sobrou um endereço "../" no index.html da ficha');
fs.writeFileSync(pagina, html);
console.log('www/ (Ficha) pronta:', fs.readdirSync(destino).join(', '));
