<?php
/**
 * CET27 year-end offer (MBA CET 2027): a thin offer strip at the top of every page, a pop-up
 * (6 s after load or on exit intent, once a day), and the offer banner on the home and MBA-CET pages.
 * Everything switches itself off after 31 Dec 2026 (India time): nothing to remove on 1 January.
 * The "Buy" links open the CET Test Series checkout with CET27 already applied.
 *
 * @package deeducare
 */

defined( 'ABSPATH' ) || exit;

/** True until the end of 31 Dec 2026, India time. */
function de_offer_live() {
	return time() < strtotime( '2027-01-01T00:00:00+05:30' );
}

/** Checkout link with the code applied. */
function de_offer_buy_url() {
	return add_query_arg( 'coupon', 'CET27', de_checkout_url( 'cet-ts' ) );
}

add_action( 'wp_enqueue_scripts', function () {
	if ( de_offer_live() && ! is_admin() ) {
		wp_enqueue_style( 'de-offer-font', 'https://fonts.googleapis.com/css2?family=Anton&display=swap', array(), null );
	}
} );

/** Strip and pop-up, once per page, at the end of the body (the script moves the strip to the top). */
add_action( 'wp_footer', function () {
	if ( ! de_offer_live() || is_admin() ) {
		return;
	}
	$buy = de_offer_buy_url();
	?>
<style id="de27-css">
  .de27-strip{position:relative;z-index:9998;background:#06683A;color:#fff;font:600 15px/1.3 system-ui,-apple-system,"Segoe UI",Poppins,sans-serif;
    display:flex;align-items:center;justify-content:center;gap:14px;padding:10px 48px;text-align:center;flex-wrap:wrap}
  .de27-strip b{color:#F2F94A}
  .de27-strip s{opacity:.7}
  .de27-strip .de27-tag{background:#F2F94A;color:#06512D;font-weight:800;font-size:12px;letter-spacing:1px;padding:3px 9px;border-radius:6px}
  .de27-strip a.de27-go{background:#F2F94A;color:#06512D;font-weight:800;font-size:13px;padding:6px 14px;border-radius:8px;text-decoration:none;white-space:nowrap}
  @media (max-width:600px){.de27-strip{gap:8px;font-size:13px;padding:8px 40px 8px 12px}.de27-strip .de27-tag,.de27-strip s{display:none}}
  .de27-strip button{position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:0;color:#fff;font-size:22px;cursor:pointer;opacity:.8}

  .de27-ov{position:fixed;inset:0;z-index:99999;background:rgba(8,20,14,.62);display:none;align-items:center;justify-content:center;padding:16px}
  .de27-ov.on{display:flex;animation:de27f .25s ease}
  @keyframes de27f{from{opacity:0}to{opacity:1}}
  .de27-pop{position:relative;width:100%;max-width:440px;max-height:94vh;overflow:auto;border-radius:24px;color:#fff;
    background:radial-gradient(120% 140% at 20% 0%,#1DBF6C 0%,#13A85C 40%,#06683A 100%);
    font:500 15px/1.4 system-ui,-apple-system,"Segoe UI",Poppins,sans-serif;padding:28px 26px 22px;box-shadow:0 30px 80px rgba(0,0,0,.4);animation:de27u .3s ease}
  @keyframes de27u{from{transform:translateY(16px)}to{transform:none}}
  .de27-pop:before{content:"";position:absolute;z-index:0;width:320px;height:320px;right:-200px;top:-190px;border:26px solid #F2F94A;border-radius:50%;pointer-events:none}
  .de27-pop>*{position:relative;z-index:1}
  .de27-pop>.de27-x{position:absolute;right:12px;top:10px;background:rgba(0,0,0,.18);border:0;color:#fff;width:34px;height:34px;border-radius:50%;font-size:20px;cursor:pointer;z-index:2}
  .de27-tagp{position:relative;display:inline-block;background:#F2F94A;color:#06512D;font-weight:800;font-size:12px;letter-spacing:1.2px;padding:5px 11px;border-radius:7px;text-transform:uppercase}
  .de27-h{position:relative;font-family:Anton,Impact,"Arial Narrow",sans-serif;font-weight:400;text-transform:uppercase;font-size:44px;line-height:1;margin:12px 0 14px;color:#fff}
  .de27-h span{color:#F2F94A}
  .de27-list{list-style:none;margin:0 0 16px;padding:0}
  .de27-list li{display:flex;align-items:center;gap:12px;font-weight:700;margin:0 0 9px}
  .de27-list i{font-style:normal;flex:none;width:36px;height:36px;border-radius:9px;background:#fff;color:#06683A;display:grid;place-items:center;font-family:Anton,Impact,sans-serif;font-size:17px}
  .de27-card{background:#fff;color:#0E1630;border-radius:18px;padding:16px 18px}
  .de27-price{display:flex;align-items:baseline;gap:10px}
  .de27-price s{color:#7a8296;font-weight:700;text-decoration-color:#E5484D;text-decoration-thickness:3px}
  .de27-price strong{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:46px;color:#06683A;line-height:1}
  .de27-code{display:flex;margin:10px 0}
  .de27-code span{flex:1;border:2px dashed #06683A;border-right:0;border-radius:10px 0 0 10px;background:#F2FBE3;color:#06512D;font-weight:800;letter-spacing:3px;font-size:20px;text-align:center;padding:9px}
  .de27-code button{border:0;background:#06683A;color:#fff;font-weight:800;font-size:13px;border-radius:0 10px 10px 0;padding:0 14px;cursor:pointer;min-width:100px}
  .de27-buy{display:block;text-align:center;background:#0E1630;color:#F2F94A;font-weight:800;letter-spacing:1px;text-transform:uppercase;text-decoration:none;border-radius:11px;padding:13px}
  .de27-ends{text-align:center;color:#E5484D;font-weight:800;font-size:12px;letter-spacing:1px;text-transform:uppercase;margin-top:9px}
  .de27-no{display:block;margin:12px auto 0;background:none;border:0;color:rgba(255,255,255,.8);font-size:13px;text-decoration:underline;cursor:pointer}

  .de27-banner{display:block;max-width:1240px;margin:16px auto 0;padding:0 16px}
  .de27-banner img{display:block;width:100%;height:auto;border-radius:18px}
</style>
<div class="de27-strip" id="de27-strip" hidden>
  <span class="de27-tag">MBA CET 2027</span>
  <span>CET Test Series at <b>₹1,399</b> <s>₹1,800</s> with code <b>CET27</b> · ends 31 Dec</span>
  <a class="de27-go" href="<?php echo esc_url( $buy ); ?>">Buy now →</a>
  <button type="button" aria-label="Close offer bar" data-de27="strip-x">×</button>
</div>

<div class="de27-ov" id="de27-ov" role="dialog" aria-modal="true" aria-labelledby="de27-h">
  <div class="de27-pop">
    <button class="de27-x" type="button" aria-label="Close" data-de27="close">×</button>
    <span class="de27-tagp">Year-end offer · MBA CET 2027</span>
    <h2 class="de27-h" id="de27-h">Your CET mocks,<br><span>₹401 off</span></h2>
    <ul class="de27-list">
      <li><i>30</i>Full-length mocks</li>
      <li><i>40</i>Sectionals, 10 per section</li>
      <li><i>3</i>Topic tests for every topic</li>
      <li><i>AI</i>Analysis + Guru, your AI mentor</li>
    </ul>
    <div class="de27-card">
      <div class="de27-price"><s>₹1,800</s><strong>₹1,399</strong></div>
      <div class="de27-code"><span>CET27</span><button type="button" data-de27="copy">Copy code</button></div>
      <a class="de27-buy" href="<?php echo esc_url( $buy ); ?>">Buy CET Test Series →</a>
      <div class="de27-ends">Offer ends 31 Dec 2026</div>
    </div>
    <button class="de27-no" type="button" data-de27="close">No thanks</button>
  </div>
</div>

<script id="de27-js">
(function(){
  var OFFER_END = new Date('2027-01-01T00:00:00+05:30');   // switches off after 31 Dec 2026 IST
  var DELAY_MS = 6000, DAY = 864e5;
  if (new Date() >= OFFER_END) return;

  function get(k){ try { return +localStorage.getItem(k) || 0; } catch(e){ return 0; } }
  function set(k){ try { localStorage.setItem(k, Date.now()); } catch(e){} }

  var strip = document.getElementById('de27-strip');
  var ov = document.getElementById('de27-ov');

  // top strip: move to the very top of the page
  if (Date.now() - get('de27_strip') > DAY) { strip.hidden = false; document.body.insertBefore(strip, document.body.firstChild); }

  // pop-up
  var shown = false;
  function open(){ if (shown || Date.now() - get('de27_pop') < DAY) return; shown = true; set('de27_pop'); ov.classList.add('on'); }
  function close(){ ov.classList.remove('on'); }
  setTimeout(open, DELAY_MS);
  document.addEventListener('mouseout', function(e){ if (!e.relatedTarget && e.clientY < 10) open(); });
  ov.addEventListener('click', function(e){ if (e.target === ov) close(); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') close(); });

  document.addEventListener('click', function(e){
    var a = e.target.closest('[data-de27]'); if (!a) return;
    var act = a.getAttribute('data-de27');
    if (act === 'close') close();
    if (act === 'strip-x') { strip.hidden = true; set('de27_strip'); }
    if (act === 'copy') {
      var done = function(){ a.textContent = 'Copied ✓'; setTimeout(function(){ a.textContent = 'Copy code'; }, 2000); };
      if (navigator.clipboard) navigator.clipboard.writeText('CET27').then(done, done); else done();
    }
  });
})();
</script>
	<?php
}, 30 );

/**
 * The offer banner right under the site header on the home page and the MBA-CET page
 * (wide image on computers, square on phones).
 */
add_filter( 'render_block_core/template-part', function ( $html, $block ) {
	if ( ! de_offer_live() || ( $block['attrs']['slug'] ?? '' ) !== 'header' || is_admin() ) {
		return $html;
	}
	if ( ! ( is_front_page() || is_page( 'mba-cet' ) ) ) {
		return $html;
	}
	$img = get_template_directory_uri() . '/assets/img/offer/';
	$banner = '<a class="de27-banner" href="' . esc_url( de_offer_buy_url() ) . '" aria-label="CET Test Series at ₹1,399 with code CET27, offer ends 31 Dec 2026">'
		. '<picture><source media="(max-width: 700px)" srcset="' . esc_url( $img . 'cet27_banner_mobile_1080x1080.webp' ) . '" width="1080" height="1080">'
		. '<img src="' . esc_url( $img . 'cet27_banner_desktop_1920x600.webp' ) . '" width="1920" height="600" alt="CET Test Series now ₹401 off: ₹1,399 with code CET27. Offer ends 31 Dec 2026." loading="eager" decoding="async"></picture></a>';
	return $html . $banner;
}, 10, 2 );
