import { Notice } from "../../ui";
export default async function Done({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  return (<><h1>Sacado</h1><Notice q={await searchParams} /><p className="mut">Este link não vale mais.</p></>);
}
