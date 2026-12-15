import {readFileSync} from 'fs';
const s=readFileSync('components/ChatBox.tsx','utf8'); let pass=0,fail=0;
const t=(n,c)=>{c?pass++:fail++; console.log((c?'PASS ':'FAIL ')+n)};
// SANNI: "Sirf botton calore" — button colours only, scene untouched
t('inactive buttons brighter glass', (s.match(/bg-white\/20 text-white ring-1 ring-white\/30/g)||[]).length>=3);
t('labels bright', (s.match(/text-white\/90/g)||[]).length>=4);
t('end call red + ring', s.includes('bg-red-500')&&s.includes('ring-2 ring-white/35'));
t('back to typing dark glass', s.includes('bg-black/55')&&s.includes('font-semibold text-white'));
t('buttons 56px', (s.match(/h-14 w-14/g)||[]).length>=4);
t('camera green dot kept', s.includes('bg-emerald-400'));
t('no scene redesign', !s.includes('CALL BOTTOM FIX'));
t('composer Call pill visible 44px+ with label', s.includes('aria-label="Call Zaara"') && s.includes('min-h-[44px]') && s.includes('>\n                Call'));
console.log(`call-bottom ${pass}/${pass+fail}`); process.exit(fail?1:0);
