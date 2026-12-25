# Server-sent events, as OpenRouter streams them (pure): feed it bytes as
# they arrive and it gives back the data of each finished event, skipping
# comments (": OPENROUTER PROCESSING") and stopping at "data: [DONE]".
class Pali::Sse
  def initialize
    @buffer = +""
    @done = false
  end

  def done? = @done

  def feed(chunk)
    return [] if @done

    @buffer << chunk
    lines = @buffer.split(/\r?\n/, -1)
    @buffer = lines.pop.to_s # the unfinished last line waits for more
    lines.filter_map do |line|
      next if @done || !line.start_with?("data:")

      data = line.delete_prefix("data:").strip
      @done = true if data == "[DONE]"
      data unless @done
    end
  end
end
