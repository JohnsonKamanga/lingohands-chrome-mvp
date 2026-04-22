// BPE Tokenizer for Moonshine STT
// LingoHands MVP

export class BPETokenizer {
  private idToToken: Map<number, string> = new Map();
  public isReady = false;

  async load(url: string): Promise<void> {
    if (this.isReady) return;
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          `Failed to load tokenizer from ${url}: ${response.statusText}`,
        );
      }

      const json = await response.json();
      const vocab = json.model.vocab;

      for (const [token, id] of Object.entries(vocab)) {
        this.idToToken.set(Number(id), token);
      }

      this.isReady = true;
      console.log(`BPETokenizer loaded with ${this.idToToken.size} tokens`);
    } catch (error) {
      console.error("Tokenizer load failed:", error);
      throw error;
    }
  }

  decode(ids: number[]): string {
    if (!this.isReady) {
      console.warn("Tokenizer not ready");
      return "";
    }

    const bytes: number[] = [];
    let text = "";
    const decoder = new TextDecoder("utf-8");

    const flushBytes = () => {
      if (bytes.length > 0) {
        text += decoder.decode(new Uint8Array(bytes));
        bytes.length = 0;
      }
    };

    for (const id of ids) {
      // 0: <unk>, 1: <s>, 2: </s>
      if (id === 0 || id === 1 || id === 2) {
        continue;
      }

      const token = this.idToToken.get(id);
      if (!token) continue;

      // Handle byte fallback tokens <0xXX>
      if (
        token.startsWith("<0x") &&
        token.endsWith(">") &&
        token.length === 6
      ) {
        const hex = token.substring(3, 5);
        bytes.push(parseInt(hex, 16));
      } else {
        flushBytes();
        // Replace '▁' with space
        text += token.replace(/▁/g, " ");
      }
    }

    flushBytes();
    return text.trim();
  }
}
