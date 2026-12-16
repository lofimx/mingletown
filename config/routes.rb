Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  # Mingle Town
  root "home#index"
  resource :session, only: [ :create, :destroy ]
  resource :settings, only: [ :show ] do
    patch :password, action: :update_password
  end
  namespace :api do
    resource :ice_servers, only: :show
  end

  # Kenney Mini world: everything lives under /kenneymini
  scope "/kenneymini", module: :kenneymini, as: :kenneymini do
    root "world#show"
    resource :character, only: [ :new, :create ]
    resources :maps, only: [ :show ], param: :slug
    resources :names, only: [ :index ]

    # Map editor (moderators only).
    namespace :editor do
      root "maps#index"
      resources :maps, param: :slug, except: [ :show ] do
        post :restore, on: :member
      end
    end
  end
end
