# Reads a PCM WAV's format, to check what the lab uploads (16 kHz, 16-bit,
# mono) and measure its length on the server rather than trust the browser.
module Pali::Speech::Wav
  Info = Data.define(:sample_rate, :channels, :bits, :seconds)

  module_function

  # The WAV's format, or nil when the bytes aren't a PCM WAV.
  def info(bytes)
    bytes = bytes.b
    return unless bytes.bytesize >= 12 && bytes[0, 4] == "RIFF" && bytes[8, 4] == "WAVE"

    at = 12
    format = nil
    while at + 8 <= bytes.bytesize
      id = bytes[at, 4]
      size = bytes[at + 4, 4].unpack1("V")
      if id == "fmt "
        tag, channels, rate, _, _, bits = bytes[at + 8, 16].unpack("vvVVvv")
        return unless tag == 1

        format = [ rate, channels, bits ]
      elsif id == "data"
        return unless format

        rate, channels, bits = format
        frames = [ size, bytes.bytesize - at - 8 ].min / (channels * bits / 8)
        return Info.new(sample_rate: rate, channels:, bits:, seconds: (frames.to_f / rate).round(3))
      end
      at += 8 + size + (size % 2)
    end
    nil
  end

  # Is it what the lab records: 16 kHz, 16-bit mono?
  def lab_format?(info) = info && info.sample_rate == 16_000 && info.channels == 1 && info.bits == 16
end
