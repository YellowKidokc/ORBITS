import dns from "node:dns";

const { resolve4, resolve6 } = dns.promises;

// Workers have no dns.lookup. This gives the address check the same answer shape.
export async function lookup(hostname: string) {
  const found = await Promise.allSettled([resolve4(hostname), resolve6(hostname)]);
  return found.flatMap(r => (r.status === "fulfilled" ? r.value.map(address => ({ address })) : []));
}
