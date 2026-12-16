import {pbkdf2} from '@noble/hashes/pbkdf2.js'
import {sha256} from '@noble/hashes/sha2.js'

// Match Node's verifier format without relying on the hosted crypto binding.
export function workerPassword(password, salt) {
  return pbkdf2(sha256, password, salt, {c:600000, dkLen:32})
}
