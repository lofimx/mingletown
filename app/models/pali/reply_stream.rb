# The words of an NPC's reply as its JSON streams in (pure): feed it the
# text as it arrives and it gives back each token of `say` once that token's
# object is complete, so the panel can show words while the rest is still
# being written. It only tracks strings and nesting; the finished reply is
# still parsed and checked by Pali::Reply.
class Pali::ReplyStream
  def initialize
    @buffer = +""
    @at = 0
    @depth = 0
    @in_string = false
    @escaped = false
    @string_start = nil
    @last_string = nil
    @key = nil          # the top-level key being read
    @token_start = nil  # where the current say token's object began
  end

  def feed(text)
    @buffer << text
    tokens = []
    while @at < @buffer.length
      c = @buffer[@at]
      if @in_string
        if @escaped then @escaped = false
        elsif c == "\\" then @escaped = true
        elsif c == '"'
          @in_string = false
          @last_string = @buffer[@string_start...@at]
        end
      else
        case c
        when '"'
          @in_string = true
          @string_start = @at + 1
        when ":"
          @key = @last_string if @depth == 1
        when "{", "["
          @depth += 1
          @token_start = @at if c == "{" && @depth == 3 && @key == "say"
        when "}", "]"
          if c == "}" && @depth == 3 && @key == "say" && @token_start
            token = parse(@buffer[@token_start..@at])
            tokens << token if token
            @token_start = nil
          end
          @depth -= 1
        end
      end
      @at += 1
    end
    tokens
  end

  private

  def parse(json)
    data = JSON.parse(json)
    Pali::Reply.token(data) if data.is_a?(Hash)
  rescue JSON::ParserError
    nil
  end
end
