# Coding tuning — build note (2026-12-14, local only, NOT pushed)

Benchmark Round 2 (tester, Python mutable-default-argument bug):
Zaara 10.0/15, Gemini 13.5/15, ChatGPT 14.8/15. Zaara's two
mistakes: first print stated [10, 20] instead of [10], and
indentation broke after `if readings is None:`. Grand total
Round1+2: ChatGPT 33.3, Gemini 32.4, Zaara 29.5 (of 35).
Recorded in zaara-benchmark-blind-test.xlsx External_HeadToHead.
Note: the train-logic extra round (Zaara 77.1561 km exact,
24/25 provisional) is kept separate, not in the grand total.

## Fix built (exactly the tuning note SANNI pasted)

1. Dynamic temperature routing (`app/api/chat/route.ts`):
   coding intent or math/logic ask (number + hisaab/calculate/
   kitna/solve/equation/step-by-step) runs at temperature 0.2 on
   every provider path (Groq, OpenRouter, Gemini, streaming);
   warm chat/science/emotional stays 0.7. Before: 0.7 everywhere.
2. Code instruction (`lib/code.ts` codeSystemInstruction):
   simulate line by line before stating output, each print
   separately in order, mutable list/dict state-at-that-moment
   ([10] then [10, 20], never final state repeated); exact
   4-space indentation, line after def/if/else/for/while/try/
   with indented, re-scan block before answering; Hinglish
   explanation + one simple everyday example for learners.

## Tests (local)

- check-audit-fixes 29/29 PASS (incl. 4 new coding-tuning checks)
- tsc clean, next build passed.

Not pushed — awaiting SANNI approval. After push, re-test the
same mutable-default question live; only then claim improvement.
