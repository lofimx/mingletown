# A self-hosted recogniser (Nemotron, IndicConformer) on a local HTTP server,
# for trying it from the lab in development. The contract (phase 8's server
# follows it): POST the WAV as the body, with ?language=pi|sa|hi and an
# optional &prompt=; the answer is JSON {"text": "..."}.
class Pali::Speech::LocalHttp
  def self.configured
    url = Pali::Speech::Config.current.local_asr_url
    new(url:) if url
  end

  def initialize(url:, transport: Pali::OpenRouter.transport, timeout: 60)
    @url = url
    @transport = transport
    @timeout = timeout
  end

  def transcribe(audio:, language:, prompt: nil)
    query = URI.encode_www_form({ language: language.code, prompt: prompt.presence }.compact)
    started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    status, _type, body = @transport.call(:post, "#{@url}?#{query}", headers: { "Content-Type" => "audio/wav" }, body: audio, timeout: @timeout)
    ms = ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round
    text = (JSON.parse(body)["text"] rescue nil)
    raise Pali::OpenRouter::Error.new("local ASR: #{status} #{body.to_s[0, 200]}", retryable: false) unless status == 200 && text.is_a?(String)

    Pali::Speech::Transcript.new(text: text.strip, seconds: nil, cost: 0, ms:)
  rescue *Pali::OpenRouter::NETWORK_ERRORS => e
    raise Pali::OpenRouter::Error.new("local ASR: #{e.class}: #{e.message}", retryable: true)
  end
end
