describe("Cloudinary config and upload middleware", () => {
  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...ORIGINAL_ENV, NODE_ENV: "test" };
    delete process.env.CLOUDINARY_URL;
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  test("extractPublicIdFromUrl parses image and raw Cloudinary URLs and ignores non-Cloudinary URLs", () => {
    const { extractPublicIdFromUrl } = require("../config/cloudinary");

    expect(
      extractPublicIdFromUrl(
        "https://res.cloudinary.com/demo/image/upload/v1712345678/farmeasy/1712345678-xyz.jpg"
      )
    ).toEqual({
      publicId: "farmeasy/1712345678-xyz",
      resourceType: "image",
    });

    expect(
      extractPublicIdFromUrl(
        "https://res.cloudinary.com/demo/image/upload/w_800,h_800,c_limit/v1712345678/farmeasy/crop%20pic.webp"
      )
    ).toEqual({
      publicId: "farmeasy/crop pic",
      resourceType: "image",
    });

    expect(
      extractPublicIdFromUrl(
        "https://res.cloudinary.com/demo/raw/upload/v1712345678/farmeasy/invoice.pdf"
      )
    ).toEqual({
      publicId: "farmeasy/invoice.pdf",
      resourceType: "raw",
    });

    expect(
      extractPublicIdFromUrl(
        "https://farmeasy-uploads.s3.ap-south-1.amazonaws.com/farmeasy/old.jpg"
      )
    ).toBeNull();
    expect(extractPublicIdFromUrl("/uploads/local.jpg")).toBeNull();
    expect(extractPublicIdFromUrl(null)).toBeNull();
  });

  test("deleteFromCloudinary calls cloudinary.uploader.destroy only when configured and URL is Cloudinary", async () => {
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "key";
    process.env.CLOUDINARY_API_SECRET = "secret";

    const mockDestroy = jest.fn().mockResolvedValue({ result: "ok" });
    jest.doMock("cloudinary", () => ({
      v2: {
        config: jest.fn(),
        uploader: {
          destroy: mockDestroy,
          upload_stream: jest.fn(),
        },
      },
    }));

    const { deleteFromCloudinary } = require("../config/cloudinary");

    await deleteFromCloudinary(
      "https://farmeasy-uploads.s3.ap-south-1.amazonaws.com/farmeasy/old.jpg"
    );
    expect(mockDestroy).not.toHaveBeenCalled();

    await deleteFromCloudinary(
      "https://res.cloudinary.com/demo/image/upload/v1712345678/farmeasy/sample.png"
    );
    expect(mockDestroy).toHaveBeenCalledWith("farmeasy/sample", {
      resource_type: "image",
    });
  });

  test("isCloudinaryConfigured reflects environment credentials", () => {
    expect(require("../config/cloudinary").isCloudinaryConfigured).toBe(false);

    jest.resetModules();
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "key";
    process.env.CLOUDINARY_API_SECRET = "secret";
    expect(require("../config/cloudinary").isCloudinaryConfigured).toBe(true);
  });

  test("upload middleware streams files to Cloudinary and sets req.file.path to secure_url", (done) => {
    const { PassThrough, Writable } = require("stream");
    process.env.CLOUDINARY_CLOUD_NAME = "demo";
    process.env.CLOUDINARY_API_KEY = "key";
    process.env.CLOUDINARY_API_SECRET = "secret";

    const mockUploadStream = jest.fn((options, cb) => {
      const chunks = [];
      return new Writable({
        write(chunk, encoding, next) {
          chunks.push(chunk);
          next();
        },
        final(next) {
          expect(options.folder).toBe("farmeasy");
          expect(options.resource_type).toBe("image");
          expect(Buffer.concat(chunks).toString()).toBe("fake-image-bytes");
          cb(null, {
            secure_url:
              "https://res.cloudinary.com/demo/image/upload/v1/farmeasy/test.jpg",
            bytes: 16,
            public_id: "farmeasy/test",
            resource_type: "image",
          });
          next();
        },
      });
    });

    jest.doMock("cloudinary", () => ({
      v2: {
        config: jest.fn(),
        uploader: {
          destroy: jest.fn(),
          upload_stream: mockUploadStream,
        },
      },
    }));

    const upload = require("../middleware/upload");
    const boundary = "----FarmEasyTestBoundary";
    const body = Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="product_image"; filename="seed.jpg"\r\n` +
        `Content-Type: image/jpeg\r\n\r\n` +
        `fake-image-bytes\r\n` +
        `--${boundary}--\r\n`
    );

    const req = new PassThrough();
    req.headers = {
      "content-type": `multipart/form-data; boundary=${boundary}`,
      "content-length": String(body.length),
    };

    upload.single("product_image")(req, {}, (err) => {
      try {
        expect(err).toBeUndefined();
        expect(mockUploadStream).toHaveBeenCalledTimes(1);
        expect(req.file.path).toBe(
          "https://res.cloudinary.com/demo/image/upload/v1/farmeasy/test.jpg"
        );
        expect(req.file.filename).toBe("farmeasy/test");
        done();
      } catch (assertionErr) {
        done(assertionErr);
      }
    });

    req.end(body);
  });
});
