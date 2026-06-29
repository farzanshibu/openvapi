from langchain_text_splitters import (
    CharacterTextSplitter,
    RecursiveCharacterTextSplitter,
    TextSplitter,
)

# Separators used for recursive / semantic splitting, coarse -> fine.
_RECURSIVE_SEPARATORS = ["\n\n", "\n", ". ", " ", ""]
_SEMANTIC_SEPARATORS = ["\n\n", "\n", ". "]


def chunk_text(
    text: str,
    strategy: str,
    chunk_size: int = 512,
    overlap: int = 64,
) -> list[dict]:
    """Split ``text`` into chunks according to ``strategy``.

    Returns a list of ``{"text": ..., "metadata": {...}}`` dicts. ``strategy``
    matches ChunkStrategy values: "fixed" | "recursive" | "semantic" |
    "parent_child".
    """
    if not text:
        return []

    if strategy == "fixed":
        splitter: TextSplitter = CharacterTextSplitter(
            separator="",
            chunk_size=chunk_size,
            chunk_overlap=overlap,
        )
        pieces = splitter.split_text(text)
        return [
            {"text": piece, "metadata": {"chunk_index": i, "strategy": strategy}}
            for i, piece in enumerate(pieces)
        ]

    if strategy == "recursive":
        splitter = RecursiveCharacterTextSplitter(
            separators=_RECURSIVE_SEPARATORS,
            chunk_size=chunk_size,
            chunk_overlap=overlap,
        )
        pieces = splitter.split_text(text)
        return [
            {"text": piece, "metadata": {"chunk_index": i, "strategy": strategy}}
            for i, piece in enumerate(pieces)
        ]

    if strategy == "semantic":
        # Approximate semantic chunking: split on paragraph/sentence boundaries
        # and let the recursive merging pack pieces up to chunk_size.
        splitter = RecursiveCharacterTextSplitter(
            separators=_SEMANTIC_SEPARATORS,
            chunk_size=chunk_size,
            chunk_overlap=overlap,
        )
        pieces = splitter.split_text(text)
        return [
            {"text": piece, "metadata": {"chunk_index": i, "strategy": strategy}}
            for i, piece in enumerate(pieces)
        ]

    if strategy == "parent_child":
        parent_splitter = RecursiveCharacterTextSplitter(
            separators=_RECURSIVE_SEPARATORS,
            chunk_size=chunk_size * 4,
            chunk_overlap=overlap,
        )
        child_splitter = RecursiveCharacterTextSplitter(
            separators=_RECURSIVE_SEPARATORS,
            chunk_size=chunk_size,
            chunk_overlap=overlap,
        )
        out: list[dict] = []
        child_index = 0
        parents = parent_splitter.split_text(text)
        for parent_index, parent_text in enumerate(parents):
            for child in child_splitter.split_text(parent_text):
                out.append(
                    {
                        "text": child,
                        "metadata": {
                            "chunk_index": child_index,
                            "strategy": strategy,
                            "parent_index": parent_index,
                            "parent_text": parent_text,
                        },
                    }
                )
                child_index += 1
        return out

    raise ValueError(f"unknown chunk strategy: {strategy!r}")


if __name__ == "__main__":
    sample = "word " * 400  # ~2000 chars, single uniform separator stream
    chunks = chunk_text(sample, "recursive", chunk_size=200, overlap=40)
    assert len(chunks) > 1, "expected the sample to split into multiple chunks"
    # With overlap, content is duplicated across boundaries, so the total
    # length of all chunks must exceed the original (no-overlap) length.
    no_overlap = chunk_text(sample, "recursive", chunk_size=200, overlap=0)
    assert sum(len(c["text"]) for c in chunks) > sum(
        len(c["text"]) for c in no_overlap
    ), "expected overlap to duplicate content across adjacent chunks"
    pc = chunk_text(sample, "parent_child", chunk_size=120, overlap=20)
    assert pc and "parent_index" in pc[0]["metadata"]
    print(f"OK: recursive={len(chunks)} chunks, parent_child={len(pc)} chunks")
