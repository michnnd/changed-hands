// Real looks at real addresses, over the network. Public Wikipedia examples only.
import fs from 'fs';import {registry,oldCopy,todayByReader,servers} from '../docs/js/look.js';
const S=JSON.parse(fs.readFileSync('docs/data/registries.json')),I=JSON.parse(fs.readFileSync('docs/data/old-index.json'));
for(const d of process.argv.slice(2)){const [r,o,t]=await Promise.all([registry(d,S),oldCopy(d,I),todayByReader('http://'+d+'/')]);console.log(d,JSON.stringify(r).slice(0,150),'\n  OLD',o.when||JSON.stringify(o),o.title,'\n  NOW',t.code,t.to,t.title)}
console.log('no such name:',(await registry('this-name-does-not-exist-24815.com',S)).s,'| servers',await servers('example.com'));
