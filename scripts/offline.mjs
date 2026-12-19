import { readFile, writeFile } from 'node:fs/promises'
const read = (file) => readFile('dist/' + file, 'utf8')
const html = await read('index.html')
const css = html.match(/<link[^>]*href="([^"]+\.css)"[^>]*>/)
const script = html.match(/<script[^>]*src="([^"]+\.js)"[^>]*><\/script>/)
if (!css || !script) throw Error('Missing JS or CSS bundle')
const style = await read(css[1])
const code = (await read(script[1])).replace(/<\/script/gi, '<\\/script')
const license = await readFile('node_modules/phaser/LICENSE.md', 'utf8')
await writeFile(
  'dist/play.html',
  html
    .replace(css[0], () => '<style>' + style + '</style>')
    .replace(script[0], '')
    .replace(
      '</body>',
      () => '<!-- Phaser 3\n' + license + ' -->\n<script type="module">' + code + '</script></body>'
    )
)
