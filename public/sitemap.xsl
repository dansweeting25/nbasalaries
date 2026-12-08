<?xml version="1.0" encoding="UTF-8"?>
<!-- Human view of the XML sitemaps (search engines ignore it). -->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
<xsl:output method="html" encoding="UTF-8" indent="yes"/>
<xsl:template match="/">
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="robots" content="noindex, follow"/><title>XML Sitemap · NBA Salaries</title>
<style>
body{margin:0;background:#0a0b0d;color:#f4f0e8;font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:1000px;margin:0 auto;padding:48px 24px}
h1{font-size:32px;letter-spacing:-.02em;margin:0 0 6px}h1 b{color:#ff8a4c}
p{color:#b9b4aa;margin:0 0 28px}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8a867e;padding:10px 12px;border-bottom:1px solid rgb(255 255 255/.15)}
td{padding:10px 12px;border-bottom:1px solid rgb(255 255 255/.08);font-variant-numeric:tabular-nums}
td:last-child{color:#8a867e;white-space:nowrap}
a{color:#f4f0e8;text-decoration:none}a:hover{color:#ff8a4c}
</style></head><body><main>
<h1>NBA <b>Salaries</b> sitemap</h1>
<xsl:choose>
<xsl:when test="s:sitemapindex">
<p><xsl:value-of select="count(s:sitemapindex/s:sitemap)"/> sitemaps.</p>
<table><tr><th>Sitemap</th><th>Last modified</th></tr>
<xsl:for-each select="s:sitemapindex/s:sitemap"><tr><td><a href="{s:loc}"><xsl:value-of select="s:loc"/></a></td><td><xsl:value-of select="substring(s:lastmod,1,10)"/></td></tr></xsl:for-each>
</table></xsl:when>
<xsl:otherwise>
<p><xsl:value-of select="count(s:urlset/s:url)"/> URLs. <a href="/sitemap_index.xml">← All sitemaps</a></p>
<table><tr><th>URL</th><th>Images</th><th>Last modified</th></tr>
<xsl:for-each select="s:urlset/s:url"><tr><td><a href="{s:loc}"><xsl:value-of select="s:loc"/></a></td><td><xsl:value-of select="count(image:image)"/></td><td><xsl:value-of select="substring(s:lastmod,1,10)"/></td></tr></xsl:for-each>
</table></xsl:otherwise>
</xsl:choose>
</main></body></html>
</xsl:template>
</xsl:stylesheet>
