from pathlib import Path

assets = Path('dist/assets')
script = next(assets.glob('*.js')).read_text().replace('</script>', '<\\/script>')
styles = next(assets.glob('*.css')).read_text()
snapshot = Path('snapshot.json').read_text().replace('<', r'\u003c')
Path('IoTGuard.html').write_text(f'''<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>IoTGuard | Pune</title>
<style>{styles}</style>
<div id="root"></div>
<script>window.iotSnapshot={snapshot}</script>
<script type="module">{script}</script>''')
