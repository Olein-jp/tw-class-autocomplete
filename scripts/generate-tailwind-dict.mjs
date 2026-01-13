import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const getArg = (name, def = null) => {
    const i = args.indexOf(name);
    if (i === -1) return def;
    return args[i + 1] ?? def;
};

const CWD = path.resolve(getArg('--cwd', process.cwd()));
const cssArg = getArg('--css', null);
const outArg = getArg('--out', 'build/tailwind-classes.js');

if (!cssArg) {
    console.error('✗ Missing --css path. Example: --css assets/tailwind/input.css');
    process.exit(1);
}

const CSS_PATH = path.resolve(CWD, cssArg);
const OUT_FILE = path.resolve(CWD, outArg);

function writeDict(list) {
    const uniq = Array.from(new Set(list.map(String)))
        .filter(Boolean)
        .sort();

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(
        OUT_FILE,
        `window.__TW_CLASSES__ = ${JSON.stringify(uniq)};\n`,
        'utf8'
    );

    console.log(`✓ Tailwind dict generated: ${uniq.length} items -> ${OUT_FILE}`);
}

async function tryTailwindV4(cssEntryPath, baseDir) {
    try {
        const mod = await import('@tailwindcss/node');
        const load = mod?.__unstable__loadDesignSystem;
        if (typeof load !== 'function') {
            throw new Error('Missing __unstable__loadDesignSystem export from @tailwindcss/node');
        }

        const stylesheet = fs.readFileSync(cssEntryPath, 'utf8');

        // ★重要：base は Tailwind を解決できるプロジェクトルート（= CWD）に固定する
        const designSystem = await load(stylesheet, {
            base: baseDir,
        });

        const entries = designSystem?.getClassList?.() || [];

// entries の要素が string / {class: string} / [class, meta...] など色々あり得る
        const list = entries
            .map((e) => {
                if (!e) return null;

                // 例: ["bg-red-500", { /* meta */ }]
                if (Array.isArray(e)) {
                    const first = e[0];
                    return typeof first === 'string' ? first : null;
                }

                // 例: { class: "bg-red-500", ... }
                if (typeof e === 'object') {
                    if (typeof e.class === 'string') return e.class;
                    if (typeof e.candidate === 'string') return e.candidate; // 念のため
                    return null;
                }

                // 例: "bg-red-500"
                if (typeof e === 'string') return e;

                return null;
            })
            .filter(Boolean);

        return list.length ? list : null;

    } catch (e) {
        console.error('[tw:dict] v4 error:', e);
        return null;
    }
}

async function main() {
    if (!fs.existsSync(CSS_PATH)) {
        console.error(`✗ CSS entry not found: ${CSS_PATH}`);
        process.exit(1);
    }

    const list = await tryTailwindV4(CSS_PATH, CWD);
    if (!list) {
        console.error('✗ Tailwind v4 class list generation failed.');
        process.exit(1);
    }

    // 任意値テンプレ（無限クラス対策）を少しだけ追加
    const templates = [
        'mt-[...]','mb-[...]','ml-[...]','mr-[...]',
        'pt-[...]','pb-[...]','pl-[...]','pr-[...]',
        'text-[...]','bg-[...]','w-[...]','h-[...]',
    ];
    for (const t of templates) list.push(t);

    writeDict(list);
}

main();