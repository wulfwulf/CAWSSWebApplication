// Generates src/types/generated/backend-api.ts from openapi/backend-api.json, the committed copy of Backend API's
// OpenAPI document (README "API types"). Run with `npm run gen:api`.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import openapiTS, { astToString } from 'openapi-typescript'

const source = new URL('../openapi/backend-api.json', import.meta.url)
const target = new URL('../src/types/generated/backend-api.ts', import.meta.url)

/** ASP.NET Core also reads numbers sent as strings, so it types them `integer | string`; it only ever sends numbers. */
function numbersOnly(node) {
  if (node === null || typeof node !== 'object') {
    return
  }
  if (Array.isArray(node.type) && node.type.some((type) => type === 'integer' || type === 'number')) {
    node.type = node.type.filter((type) => type !== 'string')
    delete node.pattern
  }
  Object.values(node).forEach(numbersOnly)
}

const document = JSON.parse(await readFile(source, 'utf8'))
numbersOnly(document)
await mkdir(new URL('.', target), { recursive: true })
await writeFile(target, astToString(await openapiTS(document)))
