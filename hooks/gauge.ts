import type { Beneath } from 'claude-code'

// A row of the conversation doesn't know where on the screen it is. So the rows
// below it are marked with blank Braille, which nobody can see, but a float that
// lies over them hears of as a shape. Each has one mark, since a line counts as
// a single shape, and its indent and its length give the number of the row.
const RUN = 12
export const GAUGE = 2 * RUN
export const mark = (row: number) => ({ indent: row % RUN, text: '⠀'.repeat(1 + Math.floor(row / RUN)) })

export const isMark = ({ x, columns, rows }: Beneath, left: number) => rows === 1 && x >= left && x < left + RUN && columns <= RUN

// How many rows the marked row is above the last one of a float.
export function depthOf(beneath: readonly Beneath[], left: number, rows: number) {
  const marks = beneath.filter(b => isMark(b, left)).sort((a, b) => b.y - a.y)
  return marks.length ? (marks[0]!.columns - 1) * RUN + marks[0]!.x - left + rows - 1 - marks[0]!.y : undefined
}
