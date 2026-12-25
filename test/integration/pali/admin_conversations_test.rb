require "test_helper"

class Pali::AdminConversationsTest < ActionDispatch::IntegrationTest
  setup do
    claimed("Ada").update!(admin: true)
    claimed("Pat")
    @conversation = Pali::Conversation.with(Pali::Player.for(username("Rae")), Pali::Persona.fetch("potter"))
    @conversation.utterances.create!(speaker: "learner", language: "pi", text: "Namo")
    @conversation.utterances.create!(speaker: "npc", language: "pi", text: "Namo, sahāya.", status: "retried", model: "vendor/m", cost: 0.0021, ms: 1500,
                                     gesture: "smiles", tokens: [ { "text" => "sahāya", "lemma" => "sahāya", "gloss" => "friend", "grammar" => "voc. sg. m." } ])
  end

  test "hidden from everyone but admins" do
    get pali_admin_conversations_path
    assert_response :redirect
    log_in "Pat", password: "hunter2hunter2"
    get pali_admin_conversations_path
    assert_response :not_found
    get pali_admin_conversation_path(@conversation)
    assert_response :not_found
  end

  test "admins see every conversation, then each transcript with how its lines were had" do
    log_in "Ada", password: "hunter2hunter2"
    get pali_admin_conversations_path
    assert_response :success
    assert_select "td", text: "Rae"
    assert_select "td a[href=?]", pali_admin_conversation_path(@conversation), text: "Bhaddā (potter)"
    assert_select "a[href=?]", pali_admin_usage_path

    get pali_admin_conversation_path(@conversation)
    assert_response :success
    assert_select "h1", text: "Rae and Bhaddā"
    assert_select "td span[lang=pi-Latn]", text: "Namo, sahāya."
    assert_select "td em", text: "smiles"
    assert_select "li", text: "sahāya: sahāya, “friend”, voc. sg. m."
    assert_select "td", text: "retried, vendor/m, 1500 ms"
  end
end
