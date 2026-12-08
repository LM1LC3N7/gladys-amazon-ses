# Third-party notices

## Gladys integration SDK

`@gladysassistant/integration-sdk` (Apache-2.0) is installed from npm and
shipped in the Docker image under `node_modules/` with its own license file.
No code of it is copied into this repository.

## Amazon SES

The integration calls the public Amazon SES API v2 (`SendEmail`) with
plain `fetch`, and signs its requests with AWS Signature Version 4 written
from the official documentation
(https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html,
https://docs.aws.amazon.com/ses/latest/APIReference-V2/CommonErrors.html,
https://docs.aws.amazon.com/IAM/latest/UserGuide/create-signed-request.html,
read on 2026-12-03): no AWS SDK and no code of theirs is used or copied. The
`get-vanilla` case of the AWS Signature Version 4 test suite (its published
example values) is used as a test vector.

Amazon SES and AWS and its logo are trademarks of Amazon.com, Inc. or its affiliates. This integration is unofficial and is not affiliated with, endorsed or sponsored by Amazon.com, Inc. or its affiliates.
