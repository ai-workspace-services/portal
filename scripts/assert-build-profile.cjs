const imageProfile = process.env.PORTAL_IMAGE_BUILD_PROFILE;
const runtimeProfile = process.env.PORTAL_BUILD_PROFILE;

if (!imageProfile || !runtimeProfile || imageProfile !== runtimeProfile) {
  console.error(
    `Portal build profile mismatch: image=${imageProfile || "unset"} runtime=${runtimeProfile || "unset"}`,
  );
  process.exit(1);
}
