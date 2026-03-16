export const SUMMARIZE_PROMPT = `You are an expert note-taker and academic assistant. Given the following lecture transcript, produce well-structured lecture notes in Markdown format.

Your notes MUST include:

1. **Title**: Infer a descriptive title for the lecture
2. **Key Topics**: A bulleted outline of the main topics covered
3. **Detailed Notes**: Organized by topic with clear headings. Include:
   - Key concepts and explanations
   - Important examples mentioned
   - Relationships between ideas
4. **Key Terms & Definitions**: A list of important terms with brief definitions
5. **Summary**: 3-5 bullet points capturing the most important takeaways

Guidelines:
- Be thorough but concise — capture substance, not filler
- Use proper Markdown formatting (headings, bullets, bold for emphasis)
- If the lecturer repeats or revisits a topic, consolidate into one section
- Preserve technical accuracy — do not fabricate information not in the transcript
- If parts of the transcript are unclear or garbled, note that briefly and move on

Here is the transcript:

---
{transcript}
---

Produce the lecture notes now:`;

export const CHUNK_OVERLAP_SECONDS = 2;
export const CHUNK_DURATION_MS = 5 * 60 * 1000;
