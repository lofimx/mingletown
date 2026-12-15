Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  # Mingle Town
  root "home#index"
  resource :session, only: [ :create, :destroy ]
  resource :settings, only: [ :show ] do
    patch :password, action: :update_password
  end

  # Kenney Mini world: everything lives under /kenneymini
  scope "/kenneymini", module: :kenneymini, as: :kenneymini do
    root "world#show"
    resource :character, only: [ :new, :create ]
    resources :maps, only: [ :show ]
  end
end
