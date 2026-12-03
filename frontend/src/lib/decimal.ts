/** Exact four-place decimal summation for displayed financial subtotals. */
export function sumDecimal(values: Array<string | null | undefined>): string | null {
  const known=values.filter((value):value is string=>value!==null && value!==undefined);
  if (!known.length) return null;
  const scale=BigInt(10000);
  const total=known.reduce((sum,value)=>{
    if (!/^-?\d+(\.\d{1,4})?$/.test(value)) throw new Error("Invalid decimal response.");
    const negative=value.startsWith("-");
    const [whole,fraction=""]=value.replace(/^-/,"").split(".");
    const n=BigInt(whole)*scale+BigInt(fraction.padEnd(4,"0"));
    return sum+(negative?-n:n);
  },BigInt(0));
  const n=total<BigInt(0)?-total:total;
  return `${total<BigInt(0)?"-":""}${n/scale}.${String(n%scale).padStart(4,"0")}`;
}
