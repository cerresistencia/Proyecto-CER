-- Keep Storage private; allow only processed images and opaque or compressed files.
update storage.buckets set allowed_mime_types=array['image/jpeg','image/png','image/webp','application/gzip','application/octet-stream'] where id='cer-evidence';
