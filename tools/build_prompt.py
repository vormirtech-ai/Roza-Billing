"""Copies supabase/ai-master-prompt.txt into web/ai-prompt.js (the built-in default prompt)."""
import json, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
txt = open(os.path.join(root, 'supabase/ai-master-prompt.txt'), encoding='utf-8').read()
open(os.path.join(root, 'web/ai-prompt.js'), 'w', encoding='utf-8').write(
    '// Generated from supabase/ai-master-prompt.txt by tools/build_prompt.py. Edit the .txt, then re-run.\n'
    'window.DEFAULT_AI_PROMPT = ' + json.dumps(txt, ensure_ascii=False) + ';\n')
