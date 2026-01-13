import { addFilter } from '@wordpress/hooks';
import { createHigherOrderComponent } from '@wordpress/compose';
import { InspectorAdvancedControls } from '@wordpress/block-editor';
import { FormTokenField } from '@wordpress/components';
import { useMemo, useState, useEffect, useRef } from '@wordpress/element';

const TW_CLASSES = Array.isArray(window.__TW_CLASSES__) ? window.__TW_CLASSES__ : [];

// ---------------- utils ----------------
function splitClassName(value) {
    return String(value || '')
        .split(/[,\s]+/) // ← カンマ＋スペース対応
        .map((s) => s.trim())
        .filter(Boolean);
}

function uniq(list) {
    return Array.from(new Set(list.filter(Boolean)));
}

function joinClassName(list) {
    return uniq(list).join(' ');
}

// debounce（候補検索の負荷軽減）
function useDebouncedValue(value, delayMs = 200) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), delayMs);
        return () => clearTimeout(t);
    }, [value, delayMs]);
    return debounced;
}

// 入力文字列から候補を作る（2文字以上 + 上限）
function useSuggestions(input) {
    const debounced = useDebouncedValue(input, 200);

    return useMemo(() => {
        const q = (debounced || '').trim().toLowerCase();
        if (q.length < 2) return [];

        const LIMIT = 200;

        // prefix優先
        const prefix = [];
        for (let i = 0; i < TW_CLASSES.length; i++) {
            const c = TW_CLASSES[i];
            if (c.toLowerCase().startsWith(q)) {
                prefix.push(c);
                if (prefix.length >= LIMIT) break;
            }
        }
        if (prefix.length) return prefix;

        // includes fallback
        const hits = [];
        for (let i = 0; i < TW_CLASSES.length; i++) {
            const c = TW_CLASSES[i];
            if (c.toLowerCase().includes(q)) {
                hits.push(c);
                if (hits.length >= LIMIT) break;
            }
        }

        // 任意値テンプレ
        const templates = [
            'mt-[...]','mb-[...]','ml-[...]','mr-[...]',
            'pt-[...]','pb-[...]','pl-[...]','pr-[...]',
            'text-[...]','bg-[...]','w-[...]','h-[...]',
            'grid-cols-[...]','[&_*]:...'
        ].filter((t) => t.toLowerCase().includes(q));

        return [...templates, ...hits].slice(0, LIMIT);
    }, [debounced]);
}

// ---------------- HOC ----------------
const withTailwindTokenField = createHigherOrderComponent(
    (BlockEdit) =>
        (props) => {
            const { isSelected, attributes, setAttributes } = props;

            const tokensFromClassName = useMemo(
                () => splitClassName(attributes?.className),
                [attributes?.className]
            );

            const [tokens, setTokens] = useState(tokensFromClassName);
            const [input, setInput] = useState('');

            const lastAppliedClassNameRef = useRef('');

            // 外部変更時のみ同期
            useEffect(() => {
                const current = String(attributes?.className || '');
                if (current === lastAppliedClassNameRef.current) return;
                setTokens(tokensFromClassName);
            }, [attributes?.className, tokensFromClassName]);

            const suggestions = useSuggestions(input);

            const onChangeTokens = (nextTokens) => {
                // ★ ここもカンマ＋スペース対応
                const cleaned = uniq(
                    (nextTokens || [])
                        .flatMap((t) => String(t || '').split(/[,\s]+/))
                        .map((t) => t.trim())
                        .filter(Boolean)
                );

                setTokens(cleaned);

                const nextClassName = joinClassName(cleaned);
                lastAppliedClassNameRef.current = nextClassName;
                setAttributes({ className: nextClassName });
            };

            return (
                <>
                    <BlockEdit {...props} />
                    {isSelected && (
                        <InspectorAdvancedControls>
                            <FormTokenField
                                label="Tailwind classes"
                                help="カンマ区切り・スペース区切りどちらでもOK。×で削除できます。"
                                value={tokens}
                                onChange={onChangeTokens}
                                suggestions={suggestions}
                                onInputChange={(v) => setInput(v || '')}
                                placeholder="例: mt-4, mb-2 md:hover:bg-red-500"
                            />
                        </InspectorAdvancedControls>
                    )}
                </>
            );
        },
    'withTailwindTokenField'
);

addFilter(
    'editor.BlockEdit',
    'tw-class-autocomplete/tokens',
    withTailwindTokenField
);
