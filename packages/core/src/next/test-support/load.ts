import { textOf } from "../../terms/fixtures.ts";
import { loadTerms } from "../../terms/load.ts";
import type { LoadResult, Terms } from "../../terms/types.ts";
import { noteText, type NoteEdit } from "./note.ts";

/** The loader's own answer for a made-up note, so that a test can count the notes that it refuses. */
export function tryNote(edit: NoteEdit): LoadResult {
  return loadTerms(noteText(textOf("valid", "minimal.yaml"), edit), "note.yaml");
}

/** A made-up note built from `minimal.yaml`. It goes through the loader, and a note that does not load throws. */
export function loadNote(edit: NoteEdit): Terms {
  const loaded = tryNote(edit);
  if (!loaded.ok) throw new Error(`the made-up note did not load: ${loaded.errors.map((item) => item.code).join(" ")}`);
  return loaded.terms;
}
