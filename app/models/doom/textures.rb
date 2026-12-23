module Doom
  # Reading a TEXTURE1 or TEXTURE2 lump (pure): the textures it defines.
  module Textures
    def self.names(bytes)
      bytes = bytes.b
      count = bytes.unpack1("l<")
      bytes.unpack("l<*", offset: 4).first(count).map { bytes.byteslice(it, 8).unpack1("Z8").upcase }
    end
  end
end
