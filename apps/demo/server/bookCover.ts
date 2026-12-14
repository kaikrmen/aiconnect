// A book's cover as the demo's MCP server returns it: a PNG of 400 by 600 pixels in the colour of the book's
// cover on the shop's cards, with a white band across its middle where a title would sit. The PNG is written
// here, so the demo ships no image file.

import { crc32, deflateSync } from 'node:zlib';
import { BOOKS } from '../src/bookCatalog.ts';
import type { Book } from '../src/bookCatalog.ts';

export const BOOK_COVER = 'book_cover';

const WIDTH = 400;
const HEIGHT = 600;
const BAND = { top: 260, bottom: 340 };
const WHITE = [255, 255, 255];
// The 8 bytes every PNG opens with.
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export const COVER_TOOL = {
  name: BOOK_COVER,
  description: 'The cover image of a book of the catalog.',
  annotations: { readOnlyHint: true },
  inputSchema: {
    type: 'object',
    properties: { title: { type: 'string', enum: BOOKS.map((book) => book.title) } },
    required: ['title'],
  },
};

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const rgbOf = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

// Each row starts with the filter byte 0, then 3 bytes a pixel.
function pixels(cover: number[]): Buffer {
  const rows = Array.from({ length: HEIGHT }, (_, y) => {
    const colour = y >= BAND.top && y < BAND.bottom ? WHITE : cover;
    const row = Buffer.alloc(1 + WIDTH * 3);
    for (let x = 0; x < WIDTH; x += 1) {
      row.set(colour, 1 + x * 3);
    }
    return row;
  });
  return Buffer.concat(rows);
}

export function coverPng(book: Book): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  // A depth of 8 bits, colour type 2 (red, green and blue), the standard compression and filter, no interlace.
  header.set([8, 2, 0, 0, 0], 8);
  const data = deflateSync(pixels(rgbOf(book.cover)));
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', data), chunk('IEND', Buffer.alloc(0))]);
}

// The tool's result: the book's facts as JSON, then its cover.
export function bookCover(args: Record<string, unknown>) {
  const book = BOOKS.find((candidate) => candidate.title === args.title);
  if (!book) {
    return { isError: true, content: [{ type: 'text' as const, text: `No book titled ${String(args.title)}` }] };
  }
  return {
    content: [
      { type: 'text' as const, text: JSON.stringify({ title: book.title, author: book.author }) },
      { type: 'image' as const, data: coverPng(book).toString('base64'), mimeType: 'image/png' },
    ],
  };
}
