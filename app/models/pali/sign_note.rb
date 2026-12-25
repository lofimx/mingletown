module Pali
  # A note on a dynamic Pali sign (see Framework::SignNotes).
  class SignNote < ApplicationRecord
    include Framework::SignNoteRecord
  end
end
