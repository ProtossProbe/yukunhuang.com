# Turns media-coverage lines written in Markdown as
#
#   [Outlet] [Article title](https://...) - Jul. 2025
#
# into structured rows (outlet badge, title, date) at build time, so the
# source in _pages/media.md stays plain Markdown. Enabled for any page whose
# front matter sets `media_items: true`.
Jekyll::Hooks.register :pages, :post_render do |page|
  next unless page.data["media_items"]

  pattern = %r{<p>\s*\[([^\]<]+)\]\s*(<a\s[^>]*>.*?</a>)\s*(?:[-–—]\s*([^<]+?))?\s*</p>}m
  page.output = page.output.gsub(pattern) do
    outlet = Regexp.last_match(1).strip
    link = Regexp.last_match(2)
    date = Regexp.last_match(3)&.strip
    html = +%(<p class="media-item"><span class="media-outlet">#{outlet}</span><span class="media-link">#{link}</span>)
    html << %(<span class="media-date">#{date}</span>) if date && !date.empty?
    html << "</p>"
    html
  end
end
