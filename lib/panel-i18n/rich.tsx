import { Fragment, type ReactNode } from "react";

/**
 * A translated sentence with parts that keep their own markup: a name in
 * bold, a time in tabular figures. The sentence is the translation, so the
 * parts stand where each language puts them.
 *
 *   rich(t("{who} beder om vagten {when}."), { who: <b>Ali</b>, when: … })
 */
export function rich(template: string, parts: Record<string, ReactNode>): ReactNode {
  return template.split(/(\{\w+\})/).map((piece, index) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    return <Fragment key={index}>{name && name in parts ? parts[name] : piece}</Fragment>;
  });
}
