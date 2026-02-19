(function() {
  'use strict';

  // Click cache and performance optimization
  var scrollThresholds = [0.25, 0.5, 0.75, 0.9];
  var firedScrollThresholds = [];
  var activeSections = {};
  var videoTrackingData = {};

  // Helper: Push to dataLayer
  function pushToDataLayer(eventName, action, eventData) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      action: action,
      event_data: eventData || {}
    });
  }

  // ========================================
  // NAVIGATION EVENTS
  // ========================================

  // Menu open/close
  function initMenuTracking() {
    var menu = document.querySelector('.section--menu');
    var lastMenuState = false;

    // Function to check menu state - checks transform/translate
    function checkMenuState() {
      if (!menu) return false;

      // First check classes
      if (menu.classList.contains('active') || menu.classList.contains('open')) {
        return true;
      }

      // Check styles
      if (menu.style.display === 'block') return true;
      if (menu.style.visibility === 'visible' && menu.style.opacity !== '0') return true;

      // Check transform - menu may be moved via translateX
      var computedStyle = window.getComputedStyle(menu);
      var transform = computedStyle.transform || computedStyle.webkitTransform;

      // If transform contains translateX(0) or matrix with 0 as last parameter, menu is visible
      if (transform && transform !== 'none') {
        // Matrix format: matrix(1, 0, 0, 1, translateX, translateY)
        var matrixMatch = transform.match(/matrix\(([^)]+)\)/);
        if (matrixMatch) {
          var values = matrixMatch[1].split(',').map(function(v) { return parseFloat(v.trim()); });
          // values[4] is translateX - if >= -10, menu is open
          if (values.length >= 5 && values[4] >= -10) {
            return true;
          }
        }
      }

      // Check if menu is visible (offsetWidth > 0)
      if (menu.offsetWidth > 0 && menu.offsetHeight > 0) {
        var rect = menu.getBoundingClientRect();
        // If menu is positioned on screen (not off-screen), it's visible
        if (rect.left < window.innerWidth && rect.right > 0) {
          return true;
        }
      }

      return false;
    }

    // Track all clicks and check if it's a menu button
    document.addEventListener('click', function(e) {
      var target = e.target;
      var foundMenuButton = false;

      // Search for menu button up through DOM
      while (target && target !== document) {
        if (target.classList) {
          if (target.classList.contains('js-show-menu') ||
              target.classList.contains('header__show') ||
              (target.tagName === 'BUTTON' && target.getAttribute('aria-label') === 'Show menu')) {
            foundMenuButton = true;
            break;
          }
        }
        target = target.parentElement;
      }

      if (foundMenuButton) {
        // State BEFORE click
        var wasOpen = lastMenuState;

        // Give time for menu state to change
        setTimeout(function() {
          var isNowOpen = checkMenuState();

          // Only push if state has changed
          if (isNowOpen && !wasOpen) {
            pushToDataLayer('navigation', 'menu_open', {});
            lastMenuState = true;
          } else if (!isNowOpen && wasOpen) {
            pushToDataLayer('navigation', 'menu_close', {});
            lastMenuState = false;
          }
        }, 300);
      }
    }, true);

    // MutationObserver backup for close detection
    if (menu && window.MutationObserver) {
      var menuObserver = new MutationObserver(function() {
        setTimeout(function() {
          var isNowOpen = checkMenuState();
          if (!isNowOpen && lastMenuState) {
            pushToDataLayer('navigation', 'menu_close', {});
            lastMenuState = false;
          }
        }, 100);
      });

      menuObserver.observe(menu, {
        attributes: true,
        attributeFilter: ['class', 'style']
      });
    }
  }

  // Menu navigation clicks
  function initMenuNavigationTracking() {
    // Check if there's a saved click in sessionStorage on load
    var savedNavClick = sessionStorage.getItem('navClick');
    if (savedNavClick) {
      try {
        var navData = JSON.parse(savedNavClick);
        // Immediately remove from storage BEFORE pushing event
        sessionStorage.removeItem('navClick');

        var completionTime = Date.now() - navData.time;

        pushToDataLayer('navigation', 'menu_navigation_complete', {
          clicked_element_text: navData.clicked_element_text,
          clicked_element_href: navData.clicked_element_href,
          navigation_completion_time: completionTime
        });
      } catch (e) {
        // Ignore parsing errors - storage already removed
      }
    }

    // Observe menu clicks - using document delegation
    var clickHandler = function(e) {
      // Check if clicked on menu link or its child
      var target = e.target;

      // Find closest parent with menu__link class
      while (target && target !== document) {
        if (target.classList && target.classList.contains('menu__link')) {
          // Found menu link
          var clickTime = Date.now();
          var targetUrl = target.href || '';
          var clickData = {
            clicked_element_text: target.textContent.trim(),
            clicked_element_href: targetUrl
          };

          // ALWAYS push menu_navigation_click
          pushToDataLayer('navigation', 'menu_navigation_click', clickData);

          // Check if this is a link leading to another page
          var currentUrl = window.location.href.split('#')[0];
          var targetUrlNoHash = targetUrl.split('#')[0];

          // Save to sessionStorage only if it leads to another page
          if (targetUrl && targetUrl !== '#' && targetUrlNoHash !== currentUrl) {
            try {
              sessionStorage.setItem('navClick', JSON.stringify({
                clicked_element_text: clickData.clicked_element_text,
                clicked_element_href: clickData.clicked_element_href,
                time: clickTime
              }));
            } catch (err) {
              // Ignore errors
            }
          }
          break;
        }
        target = target.parentElement;
      }
    };

    document.addEventListener('click', clickHandler, true);
  }

  // Language selector tracking
  function initLanguageSelectorTracking() {
    document.addEventListener('click', function(e) {
      var target = e.target;

      // Search for switch__sub-item
      while (target && target !== document) {
        if (target.classList && target.classList.contains('switch__sub-item')) {
          var countryText = target.querySelector('span');
          if (countryText) {
            var country = countryText.textContent.trim().split(' - ')[0];
            pushToDataLayer('navigation', 'menu_language_selector_click', {
              clicked_country: country
            });
          }
          break;
        }
        target = target.parentElement;
      }
    }, true);
  }

  // Social icon tracking (in menu and footer)
  function initSocialIconTracking() {
    document.addEventListener('click', function(e) {
      var target = e.target;

      // Search for footer__social or menu__social
      while (target && target !== document) {
        if (target.classList &&
            (target.classList.contains('footer__social') ||
             target.classList.contains('menu__social'))) {

          var ariaLabel = target.getAttribute('aria-label');
          if (ariaLabel) {
            pushToDataLayer('navigation', 'menu_social_icon_click', {
              clicked_icon: ariaLabel
            });
          }
          break;
        }
        target = target.parentElement;
      }
    }, true);
  }

  // ========================================
  // ENGAGEMENT EVENTS
  // ========================================

  // Viewport init - save to session storage only
  function trackViewportInit() {
    var vh = window.innerHeight;
    var vw = window.innerWidth;
    var totalHeight = document.documentElement.scrollHeight;
    var percentageVisible = Math.round((vh / totalHeight) * 100 * 100) / 100;

    var viewportData = {
      viewport_size: vw + 'x' + vh,
      viewport_width: vw,
      viewport_height: vh,
      viewport_total_length: totalHeight,
      percentage_visible: percentageVisible
    };

    // Save to session storage for easy access
    try {
      sessionStorage.setItem('viewport_data', JSON.stringify(viewportData));
      console.log('Viewport data saved to session storage:', viewportData);
    } catch (e) {
      console.error('Failed to save viewport data to session storage:', e);
    }
  }

  // Section dwell tracking
  function initSectionDwellTracking() {
    var pageLoadTime = Date.now();
    var sections = document.querySelectorAll('section[class*="section"]');

    if (!sections.length || !window.IntersectionObserver) return;

    var observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        var sectionClass = entry.target.className;

        if (entry.isIntersecting && !activeSections[sectionClass]) {
          var distanceFromTop = entry.target.offsetTop;
          var dwellStartTime = Date.now() - pageLoadTime;

          // Set timeout to only fire after 3 seconds of visibility
          activeSections[sectionClass] = setTimeout(function() {
            pushToDataLayer('engagement', 'section_dwell', {
              section: sectionClass,
              distance_from_top: distanceFromTop,
              dwell_start_time: dwellStartTime
            });
            // Mark as fired (use boolean instead of timeout ID)
            activeSections[sectionClass] = true;
          }, 3000);
        } else if (!entry.isIntersecting && activeSections[sectionClass] && typeof activeSections[sectionClass] !== 'boolean') {
          // Clear timeout if section leaves viewport before 3 seconds
          clearTimeout(activeSections[sectionClass]);
          delete activeSections[sectionClass];
        }
      });
    }, {
      threshold: 0.2,
      rootMargin: '0px'
    });

    sections.forEach(function(section) {
      observer.observe(section);
    });
  }

  // Scroll depth tracking
  function initScrollDepthTracking() {
    var ticking = false;

    function checkScrollDepth() {
      var scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var scrollPercent = scrollTop / docHeight;

      scrollThresholds.forEach(function(threshold) {
        if (scrollPercent >= threshold && firedScrollThresholds.indexOf(threshold) === -1) {
          firedScrollThresholds.push(threshold);
          pushToDataLayer('engagement', 'page_scroll', {
            percent_scrolled: threshold
          });
        }
      });

      ticking = false;
    }

    window.addEventListener('scroll', function() {
      if (!ticking) {
        window.requestAnimationFrame(checkScrollDepth);
        ticking = true;
      }
    }, {passive: true});
  }

  // CTA button clicks
  function initCTATracking() {
    document.addEventListener('click', function(e) {
      // Extended selector to include:
      // - Standard buttons with href
      // - Links styled as buttons (.button, .btn)
      // - Elements with "cta" in class
      // - Framer buttons (a[class*="framer-"] that are styled as buttons)
      var target = e.target.closest('button[href], a.button, .btn, .button, [class*="cta"], a[class*="framer-"][href]');
      if (!target) return;

      // For Framer links, only track if they look like buttons (have meaningful href, not just page anchors)
      if (target.tagName === 'A' && target.className.indexOf('framer-') !== -1) {
        // Skip if it's just a regular navigation link without button styling
        // Framer buttons typically have multiple framer-* classes
        var framerClasses = (target.className.match(/framer-/g) || []).length;
        if (framerClasses < 2) return;
      }

      var section = target.closest('section[class*="section"]');
      var sectionClass = section ? section.className : '';

      pushToDataLayer('engagement', 'cta_click', {
        clicked_element_text: target.textContent.trim(),
        clicked_element_href: target.href || target.getAttribute('data-href') || '',
        clicked_element_section: sectionClass
      });
    }, {passive: true});
  }

  // Video tracking
  function initVideoTracking() {
    var videos = document.querySelectorAll('video');
    var thresholds = [0.05, 0.25, 0.5, 0.75, 0.9];

    videos.forEach(function(video) {
      // Exclude ONLY video in header (hero background)
      var isHeaderVideo = video.closest('.section--booklovers-hero') ||
                          video.closest('.hero') ||
                          (video.closest('[class*="header"]') && !video.closest('.section--video-product'));

      // Check if this is a background video without content
      var isBackgroundVideo = video.hasAttribute('autoplay') &&
                              video.hasAttribute('loop') &&
                              video.hasAttribute('muted') &&
                              !video.closest('.section--video-product') &&
                              !video.closest('.block--video') &&
                              !video.closest('.block--video-2') &&
                              !video.closest('.video-product');

      if (isHeaderVideo || isBackgroundVideo) {
        return; // Skip background video
      }

      var videoName = video.getAttribute('data-video-name') ||
                      video.getAttribute('title') ||
                      video.currentSrc ||
                      'unnamed-video';

      var videoId = 'video_' + Math.random().toString(36).substring(2, 11);

      videoTrackingData[videoId] = {
        firedThresholds: [],
        startTime: null,
        name: videoName,
        isVisible: false,
        hasAutoplay: video.hasAttribute('autoplay'),
        userInteracted: false
      };

      // For video with autoplay - use Intersection Observer
      if (video.hasAttribute('autoplay') && window.IntersectionObserver) {
        var videoObserver = new IntersectionObserver(function(entries) {
          entries.forEach(function(entry) {
            videoTrackingData[videoId].isVisible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
          });
        }, {
          threshold: 0.5
        });

        videoObserver.observe(video);
      } else {
        // For video without autoplay always track
        videoTrackingData[videoId].isVisible = true;
      }

      // Event: play (video starts playing)
      video.addEventListener('play', function() {
        if (!videoTrackingData[videoId].startTime) {
          videoTrackingData[videoId].startTime = Date.now();
        }

        // Push video_play_button_click only if not autoplay
        if (!video.hasAttribute('autoplay')) {
          pushToDataLayer('engagement', 'video_play_button_click', {
            video_name: videoTrackingData[videoId].name
          });
        }
      }, {passive: true});

      // Event: playing (video is actively playing)
      video.addEventListener('playing', function() {
        if (!videoTrackingData[videoId].startTime) {
          videoTrackingData[videoId].startTime = Date.now();
        }
      }, {passive: true});

      // Track user interactions with video
      video.addEventListener('click', function() {
        videoTrackingData[videoId].userInteracted = true;
      }, {passive: true});

      // Event: pause (video paused) - ONLY on user click
      video.addEventListener('pause', function() {
        // Track only if:
        // 1. Video hasn't ended
        // 2. User clicked on video (userInteracted = true)
        // 3. It's not an autoplay video (those pause automatically)
        if (!video.ended && videoTrackingData[videoId].userInteracted) {
          var watchedTime = videoTrackingData[videoId].startTime ?
                           Date.now() - videoTrackingData[videoId].startTime : 0;

          pushToDataLayer('engagement', 'video_paused', {
            video_name: videoTrackingData[videoId].name,
            watched_time: watchedTime,
            current_time: Math.round(video.currentTime * 1000)
          });

          // Reset flag after pause
          videoTrackingData[videoId].userInteracted = false;
        }
      }, {passive: true});

      // Event: timeupdate (time update)
      video.addEventListener('timeupdate', function() {
        if (!video.duration) return;

        var data = videoTrackingData[videoId];

        // For autoplay - track only when video is visible (min 50%)
        if (data.hasAutoplay && !data.isVisible) {
          return;
        }

        var progress = video.currentTime / video.duration;

        thresholds.forEach(function(threshold) {
          if (progress >= threshold &&
              data.firedThresholds.indexOf(threshold) === -1) {

            data.firedThresholds.push(threshold);

            var watchedTime = data.startTime ? Date.now() - data.startTime : 0;

            pushToDataLayer('engagement', 'video_watch', {
              video_name: data.name,
              watched_threshold: threshold,
              watched_time: watchedTime
            });
          }
        });
      }, {passive: true});

      // Fallback: listen for clicks on play button
      var videoContainer = video.closest('.video-product, .block--video, .block--video-2');
      if (videoContainer) {
        var playButton = videoContainer.querySelector('.video-product__play, button[class*="play"]');
        if (playButton) {
          playButton.addEventListener('click', function() {
            setTimeout(function() {
              if (!video.paused && !videoTrackingData[videoId].startTime) {
                videoTrackingData[videoId].startTime = Date.now();
              }
            }, 100);
          }, {passive: true});
        }
      }
    });
  }

  // Email subscription tracking (Klaviyo forms)
  function initEmailSubscribeTracking() {
    var emailSubscribeFired = {};

    // SHA256 hash function for email (async)
    async function hashEmail(email) {
      if (!email || !window.crypto || !window.crypto.subtle) return null;
      try {
        var normalizedEmail = email.toLowerCase().trim();
        var encoder = new TextEncoder();
        var data = encoder.encode(normalizedEmail);
        var hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
        var hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(function(b) { return b.toString(16).padStart(2, '0'); }).join('');
      } catch (e) {
        return null;
      }
    }

    // Helper to get email from Klaviyo iframe form
    function getEmailFromIframe(iframeDoc) {
      var emailInput = iframeDoc.querySelector('input[type="email"], input[name="email"], input[id^="email"]');
      return emailInput ? emailInput.value : null;
    }

    // Helper to extract form ID from Klaviyo form
    function getKlaviyoFormId(iframeDoc) {
      var form = iframeDoc.querySelector('form[data-testid^="klaviyo-form-"]');
      if (form) {
        var testId = form.getAttribute('data-testid');
        return testId ? testId.replace('klaviyo-form-', '') : null;
      }
      return null;
    }

    // Helper to determine form location on page
    function getFormLocation(iframe) {
      var rect = iframe.getBoundingClientRect();
      var viewportHeight = window.innerHeight;
      var pageHeight = document.documentElement.scrollHeight;
      var iframeTop = rect.top + window.scrollY;

      if (iframeTop < viewportHeight * 0.3) return 'header';
      if (iframeTop > pageHeight * 0.7) return 'footer';
      return 'inline';
    }

    // Method 1: Intercept XHR requests to Klaviyo subscription endpoint
    var originalXHROpen = XMLHttpRequest.prototype.open;
    var originalXHRSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function(method, url) {
      this._klaviyoUrl = url;
      this._klaviyoMethod = method;
      return originalXHROpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function(body) {
      var xhr = this;

      if (xhr._klaviyoUrl && xhr._klaviyoUrl.indexOf('klaviyo.com') !== -1 &&
          xhr._klaviyoUrl.indexOf('/subscriptions') !== -1 &&
          xhr._klaviyoMethod === 'POST') {

        // Try to extract email from request body
        var submittedEmail = null;
        if (body) {
          try {
            var bodyData = typeof body === 'string' ? JSON.parse(body) : body;
            submittedEmail = bodyData.email || (bodyData.data && bodyData.data.attributes && bodyData.data.attributes.email);
          } catch (e) {
            // Try to get from iframe instead
          }
        }

        // If not found in body, try to get from iframe
        if (!submittedEmail) {
          var iframes = document.querySelectorAll('iframe');
          iframes.forEach(function(iframe) {
            try {
              var iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
              var email = getEmailFromIframe(iframeDoc);
              if (email) submittedEmail = email;
            } catch (e) {
              // Cross-origin iframe, skip
            }
          });
        }

        // Store email for use in load handler
        xhr._submittedEmail = submittedEmail;

        xhr.addEventListener('load', function() {
          if (xhr.status >= 200 && xhr.status < 300) {
            // Extract form ID from URL or use default
            var formId = 'unknown';

            // Find Klaviyo iframe to get form details
            var iframes = document.querySelectorAll('iframe');
            var formLocation = 'unknown';

            iframes.forEach(function(iframe) {
              try {
                var iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                var iframeFormId = getKlaviyoFormId(iframeDoc);
                if (iframeFormId) {
                  formId = iframeFormId;
                  formLocation = getFormLocation(iframe);
                }
              } catch (e) {
                // Cross-origin iframe, skip
              }
            });

            // Prevent duplicate fires
            if (!emailSubscribeFired[formId]) {
              emailSubscribeFired[formId] = true;

              // Hash email and push event
              var emailToHash = xhr._submittedEmail;
              if (emailToHash) {
                hashEmail(emailToHash).then(function(hashedEmail) {
                  pushToDataLayer('engagement', 'email_subscribe', {
                    form_id: formId,
                    form_location: formLocation,
                    email_provider: 'klaviyo',
                    user_data: {
                      sha256_email_address: hashedEmail
                    }
                  });
                });
              } else {
                pushToDataLayer('engagement', 'email_subscribe', {
                  form_id: formId,
                  form_location: formLocation,
                  email_provider: 'klaviyo'
                });
              }

              // Reset after 5 seconds to allow re-subscription tracking
              setTimeout(function() {
                delete emailSubscribeFired[formId];
              }, 5000);
            }
          }
        });
      }

      return originalXHRSend.apply(this, arguments);
    };

    // Method 2: Intercept fetch requests to Klaviyo
    var originalFetch = window.fetch;
    window.fetch = function(url, options) {
      var submittedEmail = null;

      // Try to extract email from request body before fetch
      if (options && options.body) {
        try {
          var bodyData = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
          submittedEmail = bodyData.email || (bodyData.data && bodyData.data.attributes && bodyData.data.attributes.email);
        } catch (e) {
          // Try to get from iframe instead
        }
      }

      // If not found in body, try to get from iframe
      if (!submittedEmail) {
        var iframes = document.querySelectorAll('iframe');
        iframes.forEach(function(iframe) {
          try {
            var iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
            var email = getEmailFromIframe(iframeDoc);
            if (email) submittedEmail = email;
          } catch (e) {
            // Cross-origin iframe, skip
          }
        });
      }

      var promise = originalFetch.apply(this, arguments);

      if (url && url.toString().indexOf('klaviyo.com') !== -1 &&
          url.toString().indexOf('/subscriptions') !== -1 &&
          options && options.method === 'POST') {

        promise.then(function(response) {
          if (response.ok) {
            var formId = 'unknown';
            var formLocation = 'unknown';

            // Find Klaviyo iframe to get form details
            var iframes = document.querySelectorAll('iframe');
            iframes.forEach(function(iframe) {
              try {
                var iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
                var iframeFormId = getKlaviyoFormId(iframeDoc);
                if (iframeFormId) {
                  formId = iframeFormId;
                  formLocation = getFormLocation(iframe);
                }
              } catch (e) {
                // Cross-origin iframe, skip
              }
            });

            // Prevent duplicate fires
            if (!emailSubscribeFired[formId]) {
              emailSubscribeFired[formId] = true;

              // Hash email and push event
              if (submittedEmail) {
                hashEmail(submittedEmail).then(function(hashedEmail) {
                  pushToDataLayer('engagement', 'email_subscribe', {
                    form_id: formId,
                    form_location: formLocation,
                    email_provider: 'klaviyo',
                    user_data: {
                      sha256_email_address: hashedEmail
                    }
                  });
                });
              } else {
                pushToDataLayer('engagement', 'email_subscribe', {
                  form_id: formId,
                  form_location: formLocation,
                  email_provider: 'klaviyo'
                });
              }

              setTimeout(function() {
                delete emailSubscribeFired[formId];
              }, 5000);
            }
          }
        }).catch(function() {
          // Request failed, do not track
        });
      }

      return promise;
    };

    // Method 3: Watch for Klaviyo success message in iframes (MutationObserver)
    function observeKlaviyoIframes() {
      var iframes = document.querySelectorAll('iframe');

      iframes.forEach(function(iframe) {
        try {
          var iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
          var formId = getKlaviyoFormId(iframeDoc);

          if (formId && window.MutationObserver) {
            // Store last known email value for this form
            var lastEmailValue = null;

            // Watch for email input changes
            var emailInput = iframeDoc.querySelector('input[type="email"], input[name="email"], input[id^="email"]');
            if (emailInput) {
              emailInput.addEventListener('input', function() {
                lastEmailValue = emailInput.value;
              });
              // Also capture on blur
              emailInput.addEventListener('blur', function() {
                lastEmailValue = emailInput.value;
              });
            }

            var observer = new MutationObserver(function() {
              // Check for success message indicators
              var successIndicators = iframeDoc.querySelectorAll(
                '[class*="success"], [class*="thank"], [data-testid*="success"]'
              );

              // Also check for Klaviyo rich-text success message (e.g., "Thanks for subscribing!")
              var richTextElements = iframeDoc.querySelectorAll('[id^="rich-text"]');
              var hasThankYouMessage = false;
              richTextElements.forEach(function(el) {
                var text = el.textContent || '';
                if (text.toLowerCase().indexOf('thank') !== -1 ||
                    text.toLowerCase().indexOf('subscrib') !== -1) {
                  hasThankYouMessage = true;
                }
              });

              if ((successIndicators.length > 0 || hasThankYouMessage) && !emailSubscribeFired[formId]) {
                emailSubscribeFired[formId] = true;

                // Get email from stored value or try to read from input
                var emailToHash = lastEmailValue || getEmailFromIframe(iframeDoc);
                var formLocation = getFormLocation(iframe);

                if (emailToHash) {
                  hashEmail(emailToHash).then(function(hashedEmail) {
                    pushToDataLayer('engagement', 'email_subscribe', {
                      form_id: formId,
                      form_location: formLocation,
                      email_provider: 'klaviyo',
                      user_data: {
                        sha256_email_address: hashedEmail
                      }
                    });
                  });
                } else {
                  pushToDataLayer('engagement', 'email_subscribe', {
                    form_id: formId,
                    form_location: formLocation,
                    email_provider: 'klaviyo'
                  });
                }

                setTimeout(function() {
                  delete emailSubscribeFired[formId];
                }, 5000);
              }
            });

            observer.observe(iframeDoc.body, {
              childList: true,
              subtree: true,
              attributes: true
            });
          }
        } catch (e) {
          // Cross-origin iframe, cannot observe
        }
      });
    }

    // Run iframe observation after a short delay to ensure iframes are loaded
    setTimeout(observeKlaviyoIframes, 2000);

    // Also observe for dynamically added iframes
    if (window.MutationObserver) {
      var bodyObserver = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
          if (mutation.addedNodes.length) {
            mutation.addedNodes.forEach(function(node) {
              if (node.tagName === 'IFRAME') {
                setTimeout(observeKlaviyoIframes, 500);
              }
            });
          }
        });
      });

      bodyObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  // Tab engagement tracking
  function initTabTracking() {
    document.addEventListener('click', function(e) {
      // Search for tab or accordion elements
      var target = e.target.closest('[role="tab"], .tab, [class*="tab"], .js-accordion-title, [class*="accordion"]');
      if (!target) return;

      // Get tab name from text (only from <span> or directly from element)
      var tabName = '';
      var spanElement = target.querySelector('span');
      if (spanElement) {
        tabName = spanElement.textContent.trim();
      } else {
        tabName = target.textContent.trim();
      }

      // Fallback na atrybuty
      if (!tabName) {
        tabName = target.getAttribute('aria-label') ||
                  target.getAttribute('data-tab-name') ||
                  'unknown';
      }

      // Delay push to check state AFTER click
      setTimeout(function() {
        var isNowExpanded = false;

        // For product-info__faq check class product-info__faq-minus
        var minusRect = target.querySelector('.product-info__faq-minus');
        if (minusRect) {
          // If minus is visible (display !== 'none'), accordion is COLLAPSED (+ sign)
          // If minus is hidden (display === 'none'), accordion is EXPANDED (- sign)
          var minusStyle = window.getComputedStyle(minusRect);
          isNowExpanded = minusStyle.display === 'none';
        } else {
          // Standard logic for other tabs/accordions
          isNowExpanded = target.getAttribute('aria-expanded') === 'true' ||
                         target.classList.contains('active') ||
                         target.classList.contains('open');

          // For accordion check related content
          if (target.classList.contains('js-accordion-title')) {
            var accordionContent = target.nextElementSibling;
            if (accordionContent && accordionContent.classList.contains('js-accordion-content')) {
              var contentHeight = accordionContent.offsetHeight;
              var maxHeight = accordionContent.style.maxHeight;

              // Check if maxHeight is > 0 and has actual height
              isNowExpanded = (maxHeight && maxHeight !== '0px' && contentHeight > 0);
            }
          }
        }

        var finalAction = isNowExpanded ? 'expanded' : 'collapsed';

        pushToDataLayer('engagement', 'tab_engagement', {
          tab_name: tabName,
          tab_action: finalAction
        });
      }, 150);
    }, {passive: true});
  }

  // ========================================
  // INITIALIZATION
  // ========================================

  function init() {
    // Navigation events
    initMenuTracking();
    initMenuNavigationTracking();
    initLanguageSelectorTracking();
    initSocialIconTracking();

    // Engagement events
    trackViewportInit();
    initSectionDwellTracking();
    initScrollDepthTracking();
    initCTATracking();
    initVideoTracking();
    initTabTracking();
    initEmailSubscribeTracking();
  }

  // Start tracking when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
