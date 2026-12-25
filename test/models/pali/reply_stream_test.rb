require "test_helper"

class Pali::ReplyStreamTest < ActiveSupport::TestCase
  REPLY = {
    heard: [ { text: "kahaṃ", lemma: "kahaṃ", gloss: "where", grammar: "indecl." } ],
    say: [
      { text: "Idha", lemma: "idha", gloss: "here", grammar: "indecl." },
      { text: "\"{ajā}\"", lemma: "ajā", gloss: "goat", grammar: "nom. sg. f." },
      { text: ".", lemma: nil, gloss: nil, grammar: nil }
    ],
    gesture: "points at the say: [field]",
    events: []
  }.to_json

  test "hands out each word of say as soon as its object closes, and never the learner's heard words" do
    stream = Pali::ReplyStream.new
    out = REPLY.chars.each_slice(7).flat_map { stream.feed(it.join) }
    assert_equal [ "Idha", "\"{ajā}\"", "." ], out.map { it["text"] }
    assert_equal "goat", out[1]["gloss"]
  end

  test "words come out as they would from Reply (NFC, ṃ for ṁ)" do
    stream = Pali::ReplyStream.new
    out = stream.feed({ say: [ { text: "kiṁ", lemma: "kiṁ", gloss: "what", grammar: "indecl." } ] }.to_json)
    assert_equal "kiṃ", out.first["text"]
  end

  test "a fenced or broken reply gives what it can and doesn't raise" do
    stream = Pali::ReplyStream.new
    assert_equal [ "x" ], stream.feed("```json\n{\"say\": [{\"text\": \"x\", \"lemma\": \"x\", \"gloss\": \"x\", \"grammar\": null}, {\"text\": ")
                                .map { it["text"] }
    assert_equal [], stream.feed("oops")
  end
end
