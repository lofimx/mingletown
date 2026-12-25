class ApplicationController < ActionController::Base
  # Only allow modern browsers supporting webp images, web push, badges, import maps, CSS nesting, and CSS :has.
  allow_browser versions: :modern

  helper_method :current_username, :current_user
  before_action :ensure_browser_secret

  private

  # A permanent random secret per browser (not per name), for things bound to
  # "this browser" such as Kenney Mini's DM lock. Copied into the session so
  # Action Cable can identify it alongside the name.
  def ensure_browser_secret
    cookies.signed.permanent[:mt_browser] = { value: SecureRandom.hex(32), httponly: true, same_site: :lax } if cookies.signed[:mt_browser].blank?
    session[:browser_secret] = cookies.signed[:mt_browser]
  end

  # The name this browser session is using. The session cookie expires with the
  # browser session; there is no permanent login cookie.
  def current_username
    @current_username ||= Username.new(session[:username]) if session[:username].present?
  end

  # The claimed (password-protected) User for the current name, if any.
  def current_user
    return @current_user if defined?(@current_user)

    @current_user = current_username && User.claimed(current_username)
  end

  def presence_token
    session[:presence_token] ||= SecureRandom.hex(16)
  end

  # Where "Back to …" returns (e.g. the world you opened Settings from): a
  # same-site path, or nil (never another site).
  def safe_back_path(value)
    path = value.to_s
    path if path.start_with?("/") && !path.start_with?("//") && !path.include?("\\") && path.length <= 200
  end

  # Shared response for `rate_limit ... with: :too_many_attempts`.
  def too_many_attempts
    respond_to do |format|
      format.html { redirect_back_or_to root_path, alert: RateLimits::MESSAGE, status: :see_other }
      format.any { head :too_many_requests }
    end
  end

  def require_login
    return if current_username

    remember_destination
    redirect_to root_path, alert: "Pick a name first."
  end

  # Admin pages are hidden (404) from everyone but site admins. Where a
  # world's moderators may come in too, +moderator+ says whether this person
  # is one (nil: admins only). The log says why, since the 404 itself doesn't.
  def require_admin(moderator: nil)
    return if current_user&.admin? || moderator

    logger.info "Admin page hidden (404): #{admin_refusal(moderator.nil?)}"
    head :not_found
  end

  def admin_refusal(admins_only)
    role = admins_only ? "an admin" : "an admin or this world's moderator"
    if current_user then "#{current_user.username} is logged in and claimed, but isn't #{role}"
    elsif current_username then "#{current_username} is logged in but hasn't claimed the name (no password), so can't be #{role}"
    else "no one is logged in"
    end
  end

  # Where someone was going when they were sent to log in or to a space's
  # password form: a page visit (GET, HTML) only, kept until it's used.
  def remember_destination
    session[:destination] = request.fullpath if request.get? && request.format.html?
  end

  # The remembered destination, used up, if it's a local path under +within+;
  # otherwise +fallback+.
  def take_destination(fallback, within: "/")
    path = session.delete(:destination).to_s
    LocalPath.under?(path, within) ? path : fallback
  end
end
