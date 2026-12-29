Rails.application.routes.draw do
  # www.mingle.town -> mingle.town, keeping the path (kamal-proxy serves both hosts).
  constraints(host: "www.mingle.town") do
    match "(*path)", to: redirect { |_params, request| "https://mingle.town#{request.fullpath}" }, via: :all
  end

  get "up" => "rails/health#show", as: :rails_health_check

  # Mingle Town
  root "home#index"
  get "worlds" => "home#worlds", as: :worlds
  resource :session, only: [ :create, :destroy ]
  resource :settings, only: [ :show ] do
    patch :password, action: :update_password
    patch :email, action: :update_email
    post :email_verification, action: :resend_verification
  end
  get "email/verify/:token" => "email_verifications#show", as: :verify_email
  resources :password_resets, only: [ :new, :create, :edit, :update ], param: :token
  namespace :api do
    resource :ice_servers, only: :show
    resource :name_claim, only: :show
  end
  resources :spaces, only: [ :new ] # "Create a space": choose a world first
  get "admin" => "admin#show", as: :admin

  # Pali world (language learning; not yet a World): so far its speech lab.
  scope "/pali", module: :pali, as: :pali do
    root "spaces#index"
    resource :character, only: [ :new, :create ]
    resources :names, only: [ :index ]
    resources :hearings, only: :create # push-to-talk (Pali::Listening)
    resources :recordings, only: :create # what push-to-talk recorded, whole (Pali::Recording)
    resources :recitals, only: :create # reading aloud to a crowd (Pali::Recital)
    resources :drawings, only: [ :index, :create, :show, :destroy ] # the bookshop's (Pali::Drawing)
    resources :spaces, only: [ :show ], param: :slug do
      resources :maps, only: [ :show ], param: :slug
      resource :beginning, only: [ :show, :create ]
      resource :ride, only: [ :show, :update ] do # the underground rollercoaster
        post :order
        post :merveille
        post :arrival
      end
    end

    namespace :admin do
      get "speech" => "speech#show", as: :speech
      resources :conversations, only: [ :index, :show ]
      resources :recordings, only: [ :index, :show, :update, :destroy ] do
        get :audio, on: :member
      end
      get "usage" => "usage#show", as: :usage
      resource :models, only: [ :show, :update ]
      scope "speech", module: :speech, as: :speech do
        resources :models, only: :index
        resources :speeches, only: :create
        resources :transcriptions, only: :create
        resources :ratings, only: [ :index, :create ]
        resources :clips, only: [ :index, :create, :destroy ] do
          get :audio, on: :member
          get :export, on: :collection
        end
      end
    end
  end

  # Doom world (first person, from WADs): everything lives under /doom
  scope "/doom", module: :doom, as: :doom do
    root "spaces#index"
    resource :character, only: [ :new, :create ]
    resource :combat, only: [ :update ], controller: "combat"
    resources :names, only: [ :index ]
    get "help" => "help#show", as: :help

    # Every space, for admins and world moderators.
    namespace :admin do
      resources :spaces, only: [ :index, :destroy ], param: :slug do
        post :restore, on: :member
      end
    end

    resources :spaces, only: [ :new, :create, :show, :destroy ], param: :slug do
      member do
        post :pass
        post :restore
      end
      resource :settings, only: [ :show, :update ], controller: "space_settings"
      resources :roles, only: [ :create, :destroy ], controller: "space_roles", param: :key

      resources :maps, only: [ :show ], param: :slug

      # Maps and WADs (this space's moderators and world moderators).
      namespace :manage do
        root "maps#index"
        resources :maps, param: :slug, except: [ :index, :show ] do
          post :restore, on: :member
        end
        resources :wads, only: [ :create, :destroy ]
      end
    end
  end

  # Kenney Tiny world (2D): everything lives under /kenneytiny
  scope "/kenneytiny", module: :kenneytiny, as: :kenneytiny do
    root "spaces#index"
    resource :character, only: [ :new, :create ]
    resource :combat, only: [ :update ], controller: "combat"
    resources :names, only: [ :index ]

    # Every space, for admins and world moderators.
    namespace :admin do
      resources :spaces, only: [ :index, :destroy ], param: :slug do
        post :restore, on: :member
      end
    end

    resources :spaces, only: [ :new, :create, :show, :destroy ], param: :slug do
      member do
        post :pass
        post :restore
      end
      resource :settings, only: [ :show, :update ], controller: "space_settings"
      resources :roles, only: [ :create, :destroy ], controller: "space_roles", param: :key

      resources :maps, only: [ :show ], param: :slug

      # Map editor (this space's moderators and world moderators).
      namespace :editor do
        root "maps#index"
        resources :maps, param: :slug, except: [ :show ] do
          post :restore, on: :member
        end
      end
    end
  end

  # Kenney Mini world: everything lives under /kenneymini
  scope "/kenneymini", module: :kenneymini, as: :kenneymini do
    root "spaces#index"
    resource :character, only: [ :new, :create ]
    resource :combat, only: [ :update ], controller: "combat"
    resources :names, only: [ :index ]
    get "maps/:slug" => "spaces#legacy_map", as: :legacy_map # links from before Spaces: the town's maps

    # Every space, for admins and world moderators.
    namespace :admin do
      resources :spaces, only: [ :index, :destroy ], param: :slug do
        post :restore, on: :member
      end
    end

    resources :spaces, only: [ :new, :create, :show, :destroy ], param: :slug do
      member do
        post :pass
        post :restore
      end
      resource :settings, only: [ :show, :update ], controller: "space_settings"
      resources :roles, only: [ :create, :destroy ], controller: "space_roles", param: :key

      resources :maps, only: [ :show ], param: :slug

      # Map editor (this space's moderators and world moderators).
      namespace :editor do
        root "maps#index"
        resources :maps, param: :slug, except: [ :show ] do
          post :restore, on: :member
        end
      end
    end
  end
end
