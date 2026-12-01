import { pathToFileURL } from 'node:url'
import path from 'node:path'

const productId = process.argv[2] || 'c'
const modPath = path.resolve('D:/PersonalProject/nexumlabs.new/backend/src/services/nest-product-sync.js')
const { syncViteProductToNest } = await import(pathToFileURL(modPath).href)
const result = await syncViteProductToNest(productId)
console.log(JSON.stringify(result, null, 2))
if (!result.synced) process.exitCode = 1
